from datetime import UTC, datetime
from typing import Literal
from uuid import UUID

import sqlalchemy as sa
from fastapi import APIRouter, HTTPException, Query, Response
from sqlalchemy.exc import IntegrityError

from app.api.v1.accounts import DB, User
from app.appointments import eligible
from app.models import catalog as m
from app.schemas.catalog import Slug
from app.services.accounts import Input, digest

router = APIRouter(prefix="/api/v1")
b, s, d, v = m.bookings.c, m.slots.c, m.dealers.c, m.vehicles.c
resources = m.slots.join(m.dealers).join(m.vehicles)
schedule = sa.select(
    s.id,
    s.starts_at,
    s.ends_at,
    d.city,
    d.name.label("location"),
    d.id.label("location_id"),
    v.id.label("vehicle_id"),
    v.name,
    v.slug,
    v.kind,
).select_from(resources)
records = schedule.add_columns(
    b.id.label("booking_id"), b.reference, b.status, b.reason, b.user_id
).join(m.bookings)
active = b.status.in_(["pending", "confirmed"])
future = sa.and_(active, b.starts_at > sa.func.now())
available = sa.and_(
    eligible,
    d.archived_at.is_(None),
    s.enabled,
    s.starts_at > sa.func.now(),
    ~sa.exists(
        sa.select(b.id).where(b.slot_id == s.id, b.cancelled_at.is_(None)).correlate(m.slots)
    ),
)


def rows(db, stmt):
    return [dict(x) for x in db.execute(stmt).mappings()]


def one(db, stmt):
    row = db.execute(stmt).mappings().first()
    if not row:
        raise HTTPException(404, "Record unavailable")
    return row


def conflict(message="Time unavailable or overlapping. Choose another slot."):
    return HTTPException(409, message)


def write(db, stmt):
    try:
        return db.execute(stmt).scalar()
    except IntegrityError as e:
        raise conflict() from e


@router.get("/availability/{slug}")
def availability(db: DB, slug: Slug):
    vehicle = one(db, sa.select(v.id, v.name, v.kind).where(v.slug == slug, eligible))
    return {
        "vehicle": dict(vehicle),
        "slots": rows(
            db, schedule.where(v.id == vehicle.id, available).order_by(s.starts_at, d.city)
        ),
    }


class Selection(Input):
    slot_id: UUID
    vehicle_id: UUID
    location_id: UUID


class Create(Selection):
    request_key: UUID


def target(db, item):
    slot = (
        db.execute(
            schedule.where(
                s.id == item.slot_id, v.id == item.vehicle_id, d.id == item.location_id, available
            ).with_for_update()
        )
        .mappings()
        .first()
    )
    if not slot:
        raise conflict()
    return slot


@router.post("/bookings")
def reserve(db: DB, user: User, item: Create):
    fingerprint = digest(item.model_dump_json())
    previous = db.execute(
        sa.select(b.id, b.request_digest).where(
            b.user_id == user.id, b.request_key == item.request_key
        )
    ).first()
    if previous:
        if previous.request_digest != fingerprint:
            raise conflict("Request key already used.")
        return {"id": previous.id}
    slot = target(db, item)
    key = write(
        db,
        m.bookings.insert()
        .values(
            user_id=user.id,
            slot_id=slot.id,
            starts_at=slot.starts_at,
            request_key=item.request_key,
            request_digest=fingerprint,
        )
        .returning(b.id),
    )
    return {"id": key}


@router.get("/bookings")
def history(
    db: DB,
    user: User,
    group: Literal["all", "upcoming", "completed", "cancelled", "past"] = "all",
    page: int = Query(1, ge=1),
):
    query = records.where(b.user_id == user.id)
    if group == "upcoming":
        query = query.where(future)
    elif group == "past":
        query = query.where(b.starts_at <= sa.func.now())
    elif group != "all":
        query = query.where(b.status == group)
    order = b.starts_at if group == "upcoming" else b.starts_at.desc()
    return {
        "items": rows(db, query.order_by(order).limit(10).offset((page - 1) * 10)),
        "count": db.scalar(sa.select(sa.func.count()).select_from(query.subquery())),
        "upcoming": db.scalar(sa.select(sa.func.count()).where(b.user_id == user.id, future)),
    }


def owned(db, user, key):
    return one(db, records.where(b.id == key, b.user_id == user.id))


@router.get("/bookings/{key}")
def detail(db: DB, user: User, key: UUID):
    return dict(owned(db, user, key))


@router.get("/bookings/{key}/calendar")
def calendar(db: DB, user: User, key: UUID):
    row = owned(db, user, key)
    if row.status == "cancelled":
        raise conflict("Cancelled reservation")

    def stamp(value):
        return value.astimezone(UTC).strftime("%Y%m%dT%H%M%SZ")

    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Motorverse//Simulation//EN",
        "BEGIN:VEVENT",
        f"UID:{key}@motorverse.invalid",
        "DTSTAMP:" + stamp(datetime.now(UTC)),
        "DTSTART:" + stamp(row.starts_at),
        "DTEND:" + stamp(row.ends_at),
        "SUMMARY:Motorverse demo " + row.reference,
        "LOCATION:" + row.city,
        "END:VEVENT",
        "END:VCALENDAR",
        "",
    ]
    return Response(
        "\r\n".join(lines),
        media_type="text/calendar",
        headers={"Content-Disposition": "attachment; filename=demo.ics"},
    )


@router.post("/bookings/{key}/cancel")
def cancel(db: DB, user: User, key: UUID):
    owned(db, user, key)
    if not write(
        db,
        m.bookings.update()
        .where(b.id == key, b.user_id == user.id, future)
        .values(status="cancelled", cancelled_at=sa.func.now())
        .returning(b.id),
    ):
        raise conflict("Only upcoming active appointments can be cancelled.")
    return {"id": key}


@router.post("/bookings/{key}/move")
def move(db: DB, user: User, key: UUID, item: Selection):
    original = owned(db, user, key)
    if original.vehicle_id != item.vehicle_id:
        raise conflict("Choose the same vehicle.")
    slot = target(db, item)
    if not write(
        db,
        m.bookings.update()
        .where(b.id == key, b.user_id == user.id, future)
        .values(slot_id=slot.id, starts_at=slot.starts_at, status="pending")
        .returning(b.id),
    ):
        raise conflict()
    return {"id": key}
