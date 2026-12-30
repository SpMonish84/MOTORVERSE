"""Email recovery with row-locked transitions and a short-lived HttpOnly grant."""

import hmac
import secrets
from datetime import UTC, datetime, timedelta

import sqlalchemy as sa
from fastapi import APIRouter, BackgroundTasks, HTTPException, Request, Response
from pydantic import Field

from app.api.v1.accounts import DB
from app.models.catalog import sessions as s
from app.models.catalog import users as u
from app.services import accounts as a
from app.services import mail

router = APIRouter(prefix="/api/v1/auth/recovery")
generic = {"ok": True}
ttl = timedelta(minutes=5)


class Address(a.Input):
    email: a.Email


class Verify(Address):
    code: str = Field(pattern=r"^[0-9]{6}$")


class Reset(Address):
    password: a.NewPassword
    confirm: str = Field(max_length=15)


def lookup(req: Request, db: DB, email: str, stage: str):
    a.csrf(req, db)
    a.throttle(db, stage + ":ip:" + (req.client.host if req.client else "unknown"), 40)
    a.throttle(db, stage + ":account:" + email, 10 if stage == "issue" else 20)
    return db.execute(
        sa.select(u)
        .where(u.c.email_normalized == email, u.c.disabled_at.is_(None))
        .with_for_update()
    ).first()


def mac(req: Request, email: str, stamp: datetime, code: str):
    key = req.app.state.settings.otp_key.get_secret_value().encode()
    return hmac.digest(key, f"{email}:{stamp.timestamp()}:{code}".encode(), "sha256").hex()


@router.post("/request")
def issue(req: Request, db: DB, data: Address, tasks: BackgroundTasks):
    user = lookup(req, db, data.email, "issue")
    now = datetime.now(UTC)
    code = f"{secrets.randbelow(1000000):06d}"
    digest = mac(req, data.email, now, code)
    if user and (not user.otp_sent_at or now - user.otp_sent_at >= timedelta(seconds=60)):
        db.execute(
            u.update()
            .where(u.c.id == user.id)
            .values(
                otp_digest=digest,
                otp_sent_at=now,
                otp_attempts=0,
                reset_digest=None,
                reset_until=None,
            )
        )
        tasks.add_task(
            mail.deliver,
            req.app.state.settings,
            user.email_normalized,
            user.display_name,
            "otp",
            code,
        )
    return generic


@router.post("/verify")
def verify(req: Request, res: Response, db: DB, data: Verify):
    user = lookup(req, db, data.email, "verify")
    now = datetime.now(UTC)
    valid = (
        user
        and user.otp_digest
        and user.otp_sent_at
        and now - user.otp_sent_at < ttl
        and user.otp_attempts < 5
    )
    candidate = mac(req, data.email, user.otp_sent_at if user and valid else now, data.code)
    matches = secrets.compare_digest(candidate, user.otp_digest if user and valid else "0" * 64)
    if not valid or not matches:
        if user and valid:
            db.execute(
                u.update()
                .where(u.c.id == user.id)
                .values(
                    otp_attempts=user.otp_attempts + 1,
                    otp_digest=None if user.otp_attempts >= 4 else user.otp_digest,
                )
            )
        db.commit()
        raise HTTPException(400, "Invalid or expired code.")
    assert user is not None
    token = secrets.token_urlsafe(32)
    db.execute(
        u.update()
        .where(u.c.id == user.id)
        .values(otp_digest=None, reset_digest=a.digest(token), reset_until=now + ttl)
    )
    a.cookie(req, res, "_reset", token, 300)
    return generic


@router.post("/reset")
def reset(req: Request, res: Response, db: DB, data: Reset, tasks: BackgroundTasks):
    user = lookup(req, db, data.email, "reset")
    token = req.cookies.get(req.app.state.cookie + "_reset", "")
    now = datetime.now(UTC)
    if (
        not user
        or not user.reset_digest
        or not user.reset_until
        or user.reset_until <= now
        or not secrets.compare_digest(user.reset_digest, a.digest(token))
    ):
        db.commit()
        raise HTTPException(400, "Recovery expired. Request another code.")
    if data.password != data.confirm:
        db.commit()
        raise HTTPException(422, "Passwords must match.")
    with a.workers:
        hashed = a.hasher.hash(data.password)
    db.execute(
        u.update()
        .where(u.c.id == user.id)
        .values(password_hash=hashed, reset_digest=None, reset_until=None, otp_digest=None)
    )
    db.execute(
        s.update().where(s.c.user_id == user.id, s.c.revoked_at.is_(None)).values(revoked_at=now)
    )
    a.cookie(req, res, "_reset", "", 0)
    tasks.add_task(
        mail.deliver, req.app.state.settings, user.email_normalized, user.display_name, "changed"
    )
    return generic
