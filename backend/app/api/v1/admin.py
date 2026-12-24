from datetime import UTC, date, datetime, timedelta
from typing import Annotated, Literal
from uuid import UUID

import sqlalchemy as sa
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import AwareDatetime, Field, StrictBool

from app.api.v1.accounts import DB, User
from app.api.v1.reservations import (
    active,
    b,
    conflict,
    d,
    future,
    one,
    records,
    resources,
    rows,
    s,
    schedule,
    v,
    write,
)
from app.appointments import eligible
from app.models import catalog as m
from app.services.accounts import Input, Name


def administrator(user: User):
    if user.role != "admin":
        raise HTTPException(403, "Administrator access required")
    return user


Admin = Annotated[sa.RowMapping, Depends(administrator, scope="function")]
router = APIRouter(prefix="/api/v1/admin", dependencies=[Depends(administrator, scope="function")])
u, a = m.users.c, m.audit.c

day = sa.cast(sa.func.timezone("Asia/Kolkata", s.starts_at), sa.Date)
joined = resources.join(m.bookings)


def log(db, actor, req, resource, key, action, **changes):
    db.execute(
        m.audit.insert().values(
            actor_id=actor.id,
            action=action,
            resource_type=resource,
            resource_id=key,
            trace_id=req.state.request_id,
            redacted_changes=changes,
        )
    )


@router.get("/overview")
def metrics(db: DB):
    def count(rule):
        return sa.func.count().filter(rule)

    totals = one(
        db,
        sa.select(
            sa.select(sa.func.count())
            .where(u.role == "member")
            .scalar_subquery()
            .label("customers"),
            sa.select(sa.func.count())
            .where(v.published, v.archived_at.is_(None))
            .scalar_subquery()
            .label("published"),
            sa.func.count(b.id).label("reservations"),
            count(future).label("upcoming"),
            count(b.status == "completed").label("completed"),
            count(b.status == "cancelled").label("cancelled"),
        ),
    )

    def group(col, trend=False):
        stmt = (
            sa.select(col.label("label"), sa.func.count().label("value"))
            .select_from(joined)
            .group_by(col)
        )
        return rows(db, stmt.order_by(col.desc() if trend else sa.func.count().desc()).limit(10))

    return {
        "totals": dict(totals),
        "charts": {
            "Most booked": group(v.name),
            "Locations": group(d.city),
            "Vehicle mix": group(v.kind),
            "Appointment dates": group(day, True),
        },
    }


def paginate(db, stmt, page):
    data = rows(db, stmt.offset((page - 1) * 12).limit(13))
    return {"items": data[:12], "more": len(data) > 12}


@router.get("/locations")
def locations(db: DB):
    return {
        "locations": rows(db, sa.select(d.id, d.name, d.city, d.archived_at).order_by(d.city)),
        "vehicles": rows(db, sa.select(v.id, v.name).where(eligible).order_by(v.name)),
    }


@router.get("/vehicles")
def vehicles(
    db: DB,
    q: str = Query("", max_length=80),
    kind: Literal["car", "bike"] | None = None,
    page: int = Query(1, ge=1),
):
    stmt = sa.select(
        v.id,
        v.name,
        v.slug,
        v.kind,
        v.road_legal,
        v.short_description,
        v.featured,
        v.published,
        v.verification,
        v.archived_at,
        sa.or_(v.test_drive, v.test_ride).label("bookable"),
    ).where(v.name.icontains(q, autoescape=True))
    if kind:
        stmt = stmt.where(v.kind == kind)
    return paginate(db, stmt.order_by(v.name, v.id), page)


class Metadata(Input):
    published: StrictBool
    featured: StrictBool
    bookable: StrictBool
    short_description: str = Field(max_length=280)


def protected(db, rule):
    if db.scalar(
        sa.select(b.id).select_from(joined).where(rule, active, s.ends_at > sa.func.now()).limit(1)
    ):
        raise conflict("Resolve active reservations first.")


@router.post("/vehicles/{key}")
def edit(db: DB, actor: Admin, req: Request, key: UUID, data: Metadata):
    row = one(
        db, sa.select(m.vehicles).where(v.id == key, v.archived_at.is_(None)).with_for_update()
    )
    if data.bookable and (not row.road_legal or row.competition_only or not data.published):
        raise conflict("Booking requires a published road vehicle.")
    if not data.bookable or not data.published:
        protected(db, v.id == key)
    db.execute(
        m.vehicles.update()
        .where(v.id == key)
        .values(
            published=data.published,
            featured=data.featured,
            short_description=data.short_description.strip() or None,
            test_drive=data.bookable and row.kind == "car",
            test_ride=data.bookable and row.kind == "bike",
            revision=v.revision + 1,
        )
    )
    log(
        db,
        actor,
        req,
        "vehicle",
        key,
        "edit",
        published=data.published,
        featured=data.featured,
        bookable=data.bookable,
    )
    return {"ok": True}


@router.get("/bookings")
def bookings(
    db: DB,
    q: str = Query("", max_length=60),
    status: str | None = None,
    vehicle: UUID | None = None,
    location: UUID | None = None,
    on: date | None = None,
    customer: UUID | None = None,
    page: int = Query(1, ge=1),
):
    stmt = (
        records.add_columns(u.display_name)
        .join(m.users, m.users.c.id == b.user_id)
        .where(b.reference.icontains(q, autoescape=True))
    )
    for col, value in [
        (b.status, status),
        (s.vehicle_id, vehicle),
        (s.dealership_id, location),
        (day, on),
        (b.user_id, customer),
    ]:
        if value is not None:
            stmt = stmt.where(col == value)
    return paginate(db, stmt.order_by(s.starts_at.desc(), b.id), page)


class Transition(Input):
    status: Literal["confirmed", "completed", "cancelled", "no-show"]
    reason: Name | None = None


@router.post("/bookings/{key}")
def transition(db: DB, actor: Admin, req: Request, key: UUID, data: Transition):
    row = one(db, sa.select(m.bookings).where(b.id == key).with_for_update())
    now = datetime.now(UTC)
    change: dict = {"status": data.status}
    if data.status == "cancelled":
        valid = row.status in ("pending", "confirmed") and row.starts_at > now and data.reason
        change.update(cancelled_at=now, reason=data.reason)
    elif data.status == "confirmed":
        valid = row.status == "pending" and row.starts_at > now
    else:
        valid = row.status in ("pending", "confirmed") and row.starts_at + timedelta(hours=1) <= now
    if not valid:
        raise conflict("Invalid status, time or missing cancellation reason.")
    db.execute(m.bookings.update().where(b.id == key).values(**change))
    log(db, actor, req, "booking", key, data.status, previous=row.status)
    return {"ok": True}


@router.get("/slots")
def slots(
    db: DB,
    page: int = Query(1, ge=1),
    location: UUID | None = None,
    vehicle: UUID | None = None,
    on: date | None = None,
):
    stmt = schedule.add_columns(
        s.enabled,
        sa.exists(sa.select(b.id).where(b.slot_id == s.id, b.cancelled_at.is_(None))).label(
            "reserved"
        ),
    ).where(s.starts_at > sa.func.now())
    if location:
        stmt = stmt.where(d.id == location)
    if vehicle:
        stmt = stmt.where(v.id == vehicle)
    if on:
        stmt = stmt.where(day == on)
    return paginate(db, stmt.order_by(s.starts_at, s.id), page)


class Slot(Input):
    location_id: UUID
    vehicle_id: UUID
    starts_at: AwareDatetime


@router.post("/slots")
def create(db: DB, actor: Admin, req: Request, data: Slot):
    start = data.starts_at.astimezone(UTC)
    if start <= datetime.now(UTC) or start.minute or start.second or start.microsecond:
        raise conflict("Choose a future time on the half hour in India.")
    one(
        db,
        sa.select(d.id).where(d.id == data.location_id, d.archived_at.is_(None)).with_for_update(),
    )
    one(db, sa.select(v.id).where(v.id == data.vehicle_id, eligible).with_for_update())
    key = write(
        db,
        m.slots.insert()
        .values(
            dealership_id=data.location_id,
            vehicle_id=data.vehicle_id,
            starts_at=start,
            ends_at=start + timedelta(hours=1),
            enabled=True,
        )
        .returning(s.id),
    )
    log(db, actor, req, "slot", key, "create")
    return {"id": key}


class Toggle(Input):
    enabled: StrictBool


@router.post("/slots/{key}")
def toggle(db: DB, actor: Admin, req: Request, key: UUID, data: Toggle):
    one(db, sa.select(s.id).where(s.id == key, s.starts_at > sa.func.now()).with_for_update())
    protected(db, s.id == key)
    db.execute(m.slots.update().where(s.id == key).values(enabled=data.enabled))
    log(db, actor, req, "slot", key, "availability", enabled=data.enabled)
    return {"ok": True}


@router.post("/locations/{key}")
def location_toggle(db: DB, actor: Admin, req: Request, key: UUID, data: Toggle):
    one(db, sa.select(d.id).where(d.id == key).with_for_update())
    if not data.enabled:
        protected(db, d.id == key)
    db.execute(
        m.dealers.update()
        .where(d.id == key)
        .values(archived_at=None if data.enabled else sa.func.now())
    )
    log(db, actor, req, "location", key, "availability", enabled=data.enabled)
    return {"ok": True}


@router.get("/users")
def customers(db: DB, page: int = Query(1, ge=1), q: str = Query("", max_length=80)):
    return paginate(
        db,
        sa.select(u.id, u.display_name, u.disabled_at, u.created_at)
        .where(u.role == "member", u.display_name.icontains(q, autoescape=True))
        .order_by(u.created_at.desc(), u.id),
        page,
    )


@router.post("/users/{key}")
def suspend(db: DB, actor: Admin, req: Request, key: UUID, data: Toggle):
    one(db, sa.select(u.id).where(u.id == key, u.role == "member").with_for_update())
    db.execute(
        m.users.update()
        .where(u.id == key)
        .values(disabled_at=None if data.enabled else sa.func.now())
    )
    if not data.enabled:
        db.execute(
            m.sessions.update().where(m.sessions.c.user_id == key).values(revoked_at=sa.func.now())
        )
    log(db, actor, req, "customer", key, "access", enabled=data.enabled)
    return {"ok": True}


@router.get("/activity")
def activity(db: DB, page: int = Query(1, ge=1)):
    return paginate(
        db,
        sa.select(
            a.id, a.actor_id, a.resource_type, a.resource_id, a.created_at, a.action
        ).order_by(a.created_at.desc(), a.id),
        page,
    )
