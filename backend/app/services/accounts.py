import base64
import hashlib
import re
import secrets
import unicodedata
from datetime import UTC, date, datetime, timedelta
from threading import BoundedSemaphore
from typing import Annotated, Literal
from uuid import UUID

import phonenumbers
import sqlalchemy as sa
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import HTTPException, Request, Response
from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    model_validator,
)
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models import catalog as m
from app.models.catalog import builds as b
from app.models.catalog import garage as g
from app.models.catalog import limits as l
from app.models.catalog import sessions as s
from app.models.catalog import users as u
from app.repositories.catalog import public, v
from app.schemas.catalog import Preview
from app.services.catalog import quote
from app.services.concepts import PRICES, concept

hasher = PasswordHasher(parallelism=1)
dummy = hasher.hash(secrets.token_urlsafe())
workers = BoundedSemaphore(3)
invalid = "Unable to authenticate with those details."
Name = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=48, pattern=r"^[^\p{C}]+$"),
]
Password = Annotated[str, Field(min_length=8, max_length=128)]
POLICY = "Use 8–15 characters with uppercase, lowercase, a digit and a symbol."


def validate_password(value: str) -> str:
    categories = {unicodedata.category(c) for c in value}
    if (
        not 8 <= len(value) <= 15
        or not {"Lu", "Ll", "Nd"} <= categories
        or not any(c[0] in "PS" for c in categories)
    ):
        raise ValueError(POLICY)
    return value


NewPassword = Annotated[str, AfterValidator(validate_password)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


Email = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        to_lower=True,
        max_length=254,
        pattern=r"^[a-zA-Z0-9_+%-]+(\.[a-zA-Z0-9_+%-]+)*@([a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$",
    ),
]


def normalize_phone(value: str) -> str:
    if not re.fullmatch(r"[+][0-9() .-]{6,32}", value.strip()):
        raise ValueError("Include a country code")
    try:
        number = phonenumbers.parse(value.strip(), None)
    except phonenumbers.NumberParseException:
        raise ValueError("Invalid phone") from None
    if not phonenumbers.is_valid_number(number):
        raise ValueError("Invalid phone")
    return phonenumbers.format_number(number, phonenumbers.PhoneNumberFormat.E164)


Phone = Annotated[str, AfterValidator(normalize_phone)]


class PhoneInput(Input):
    country: Literal["", "IN"] = ""

    @model_validator(mode="before")
    @classmethod
    def national_phone(cls, values: object) -> object:
        if isinstance(values, dict) and values.get("country") == "IN":
            key = "phone" if "phone" in values else "email"
            value = values.get(key)
            if isinstance(value, str) and "@" not in value and not value.strip().startswith("+"):
                if not re.fullmatch(r"[0-9() .-]{7,32}", value.strip()):
                    raise ValueError("Invalid phone")
                try:
                    number = phonenumbers.parse(value, "IN")
                except phonenumbers.NumberParseException:
                    raise ValueError("Invalid phone") from None
                if not phonenumbers.is_valid_number_for_region(number, "IN"):
                    raise ValueError("Invalid phone")
                return {
                    **values,
                    key: phonenumbers.format_number(number, phonenumbers.PhoneNumberFormat.E164),
                }
        return values


class Login(PhoneInput):
    email: Email | Phone
    password: Password


class Profile(Input):
    display_name: Name


class Details(Input):
    birth_date: date | None = None
    city: Name | None = None
    country: Name | None = None
    category: Literal["Cars", "Motorcycles"] | None = None
    manufacturer: Name | None = None
    portrait: str | None = Field(default=None, max_length=49152)

    @model_validator(mode="after")
    def validate_details(self):
        if self.birth_date and not date(1900, 1, 1) <= self.birth_date <= datetime.now(UTC).date():
            raise ValueError("Invalid birth date")
        # Only fixed-size raw RGBA can cross the API. Never serve a user file.
        if (
            self.portrait is not None
            and len(base64.b64decode(self.portrait, validate=True)) != 96 * 96 * 4
        ):
            raise ValueError("Expected 96px RGBA portrait")
        return self


class EditProfile(Profile):
    details: Details | None = None
    phone: Phone | None = None
    email: Email | None = None
    current: str = Field(default="", max_length=128)


class Register(Profile, PhoneInput):
    phone: Phone
    email: Email
    password: NewPassword
    confirm: str = Field(max_length=15)


class Change(Input):
    current: Password
    password: NewPassword


class Build(Input):
    name: Name
    slug: Literal["gt", "r-sport"]
    code: str = Field(pattern=r"^1\.[0-9]{11}$")


class Import(Input):
    vehicles: list[UUID] = Field(max_length=500)
    builds: list[Build] = Field(max_length=32)


def digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def current(req: Request, db: Session):
    token = req.cookies.get(req.app.state.cookie, "")
    if not re.fullmatch(r"[\w-]{43}", token, re.ASCII):
        return None
    return (
        db.execute(
            sa.select(
                u.c.id,
                u.c.display_name,
                u.c.role,
                u.c.email_normalized.label("email"),
                s.c.id.label("sid"),
                s.c.csrf_digest,
            )
            .join(s)
            .where(
                s.c.token_digest == digest(token),
                s.c.revoked_at.is_(None),
                u.c.disabled_at.is_(None),
                s.c.expires_at > sa.func.now(),
                s.c.last_seen_at > sa.func.now() - timedelta(minutes=30),
            )
            .with_for_update()
        )
        .mappings()
        .first()
    )


def cookie(req: Request, res: Response, key: str, value: str, age: int):
    res.set_cookie(
        req.app.state.cookie + key,
        value,
        max_age=age,
        secure=req.app.state.secure,
        httponly=True,
        samesite="lax",
    )


def guest_token(anon: str, raw: str) -> str:
    # Bind the guest challenge to any stale cookie. A late GET must never
    # set or clear the login cookie after a parallel tab rotates it.
    return digest("csrf:" + anon + (":" + digest(raw) if raw else ""))


def csrf(req: Request, db: Session):
    state = req.app.state
    raw = req.cookies.get(state.cookie, "")
    row = current(req, db)
    anon = req.cookies.get(state.cookie + "_guest", "")
    supplied = req.headers.get("x-csrf-token", "")
    if (
        req.headers.get("origin") not in state.origins
        or not re.fullmatch("[a-f0-9]{64}", supplied)
        or not (
            secrets.compare_digest(digest(supplied), row.csrf_digest)
            if row
            else bool(anon and secrets.compare_digest(supplied, guest_token(anon, raw)))
        )
    ):
        raise HTTPException(403, "Refresh the page and try again.")
    return row


def rotate(req: Request, res: Response, db: Session, uid: UUID):
    token = secrets.token_urlsafe(32)
    now = datetime.now(UTC)
    db.execute(
        s.update()
        .where(s.c.token_digest == digest(req.cookies.get(req.app.state.cookie, "")))
        .values(revoked_at=now)
    )
    db.execute(
        s.insert().values(
            user_id=uid,
            token_digest=digest(token),
            csrf_digest=digest(digest("csrf:" + token)),
            last_seen_at=now,
            expires_at=now + timedelta(hours=12),
        )
    )
    cookie(req, res, "", token, 43200)
    cookie(req, res, "_guest", "", 0)


def throttle(db: Session, key: str, maximum: int) -> str:
    bucket = digest(key)
    deadline = sa.func.now() + timedelta(minutes=15)
    expired = l.c.deadline <= sa.func.now()
    stmt = (
        insert(l)
        .values(bucket=bucket, attempts=1, deadline=deadline)
        .on_conflict_do_update(
            index_elements=[l.c.bucket],
            set_={
                "attempts": sa.case((expired, 1), else_=l.c.attempts + 1),
                "deadline": sa.case((expired, deadline), else_=l.c.deadline),
                "updated_at": sa.func.now(),
            },
        )
        .returning(l.c.attempts)
    )
    count = db.execute(stmt).scalar_one()
    if count > maximum:
        db.commit()
        raise HTTPException(429, "Too many attempts. Try again in 15 minutes.")
    return bucket


def verify(db: Session, encoded: str, password: str):
    try:
        with workers:
            hasher.verify(encoded, password)
    except VerifyMismatchError:
        db.commit()
        raise HTTPException(401, invalid) from None


def priced(db: Session, item: Build) -> int:
    model = concept(item.slug)
    groups = list(dict.fromkeys(o.group_key for o in model["options"]))
    try:
        choices = {k: list(PRICES[k])[int(i)] for k, i in zip(groups, item.code[2:], strict=True)}
    except IndexError, ValueError:
        raise HTTPException(422, "Invalid Studio options") from None
    ids = [o.id for o in model["options"] if choices[o.group_key] == o.code]
    return quote(db, Preview(vehicle_id=model["id"], revision=1, option_ids=ids))["total_cents"]


def snapshot(db: Session, user):
    garage = (
        public.join(g, g.c.vehicle_id == v.id)
        .where(g.c.user_id == user.id, g.c.configuration_id.is_(None))
        .with_only_columns(v.id, v.name, v.slug, v.kind)
        .order_by(g.c.created_at.desc())
    )
    builds = db.execute(
        sa.select(b.c.id, b.c.name, b.c.slug, b.c.code)
        .where(b.c.user_id == user.id)
        .order_by(b.c.updated_at.desc())
    ).mappings()
    return {
        "id": user.id,
        "email": user.email,
        "display_name": user.display_name,
        "role": user.role,
        "vehicles": [dict(x) for x in db.execute(garage).mappings()],
        "builds": [
            dict(x, total_cents=priced(db, Build(name=x.name, slug=x.slug, code=x.code)))
            for x in builds
        ],
    }


def save(db: Session, uid: UUID, items: Import, guest: bool):
    ids = set(items.vehicles)
    if ids:
        found = set(db.scalars(public.with_only_columns(v.id).where(v.id.in_(ids))))
        if found != ids:
            raise HTTPException(404, "Vehicle unavailable")
        db.execute(
            insert(g).on_conflict_do_nothing(), [{"user_id": uid, "vehicle_id": i} for i in ids]
        )
    for item in items.builds:
        priced(db, item)
        db.execute(
            insert(b)
            .values(
                **item.model_dump(),
                user_id=uid,
                import_key=digest(item.model_dump_json()) if guest else None,
            )
            .on_conflict_do_nothing()
        )


class Deletion(Input):
    current: Password
    confirmation: Literal["DELETE"]


def erase(db: Session, uid: UUID, data: Deletion) -> None:
    # member() holds the account and session locks until the request commits.
    row = db.execute(sa.select(u).where(u.c.id == uid).with_for_update()).one()
    throttle(db, "delete:" + str(uid), 5)
    verify(db, row.password_hash, data.current)
    if row.role == "admin":
        # Serialize concurrent admin deletions before counting active peers.
        db.execute(sa.select(sa.func.pg_advisory_xact_lock(12783004)))
        if not db.scalar(
            sa.select(u.c.id)
            .where(u.c.id != uid, u.c.role == "admin", u.c.disabled_at.is_(None))
            .limit(1)
        ):
            raise HTTPException(409, "Another active administrator is required before deletion.")
    bookings = m.bookings
    audit = m.audit
    owned = sa.select(bookings.c.id).where(bookings.c.user_id == uid)
    db.execute(
        audit.delete().where(
            sa.or_(
                audit.c.resource_id == uid,
                sa.and_(audit.c.resource_type == "booking", audit.c.resource_id.in_(owned)),
            )
        )
    )
    # Operational changes to unrelated resources survive without actor or request identifiers.
    db.execute(
        audit.update()
        .where(audit.c.actor_id == uid)
        .values(actor_id=None, trace_id="removed", redacted_changes={})
    )
    for table in (bookings, g, m.metadata.tables["configurations"]):
        db.execute(table.delete().where(table.c.user_id == uid))
    keys = ["password:" + str(uid), "delete:" + str(uid), "email:" + row.email_normalized]
    keys.extend(
        stage + ":account:" + row.email_normalized for stage in ("issue", "verify", "reset")
    )
    if row.phone:
        keys.append("email:" + row.phone)
    db.execute(l.delete().where(l.c.bucket.in_([digest(k) for k in keys])))
    # Session, studio build and configuration item foreign keys cascade.
    db.execute(u.delete().where(u.c.id == uid))
