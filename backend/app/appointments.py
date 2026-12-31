"""Local demo calendar and explicit operator provisioning."""

import argparse
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import insert

from app.core.config import Settings
from app.core.database import open_engine
from app.models.catalog import audit, dealers, sessions, slots, users, vehicles

cities = ("Bengaluru", "Chennai", "Hyderabad", "Mumbai", "Delhi")
v = vehicles.c
eligible = sa.and_(
    v.published,
    v.archived_at.is_(None),
    v.road_legal.is_(True),
    ~v.competition_only,
    sa.or_(v.test_ride, v.test_drive),
)


def calendar(db: sa.Connection):
    # Indian venues share UTC+05:30 year round. Anchor the booking horizon
    # to their local date. The published hours below are already in UTC.
    today = (datetime.now(UTC) + timedelta(hours=5, minutes=30)).replace(
        hour=0, minute=0, second=0, microsecond=0
    )
    ids = list(db.scalars(sa.select(v.id).where(eligible)))
    for city in cities:
        name = "Motorverse Fictional Lab · " + city
        db.execute(
            insert(dealers)
            .values(city=city, name=name, timezone="Asia/Kolkata")
            .on_conflict_do_nothing()
        )
        location = db.scalar(
            sa.select(dealers.c.id).where(
                dealers.c.name == name, dealers.c.city == city, dealers.c.archived_at.is_(None)
            )
        )
        if not location or not ids:
            continue
        times = [
            today.replace(hour=h) + timedelta(days=i)
            for i in range(1, 15)
            for h in (4, 6, 9, 11)
            if (today + timedelta(days=i)).weekday() != 0
        ]
        db.execute(
            insert(slots).on_conflict_do_nothing(),
            [
                {
                    "vehicle_id": vid,
                    "dealership_id": location,
                    "starts_at": start,
                    "ends_at": start + timedelta(hours=1),
                    "enabled": True,
                }
                for vid in ids
                for start in times
            ],
        )


def promote(db: sa.Connection, email: str):
    uid = db.scalar(
        users.update()
        .where(
            users.c.email_normalized == email.strip().lower(),
            users.c.disabled_at.is_(None),
            users.c.role == "member",
        )
        .values(role="admin")
        .returning(users.c.id)
    )
    if not uid:
        raise SystemExit("Select an existing active member.")
    db.execute(sessions.update().where(sessions.c.user_id == uid).values(revoked_at=sa.func.now()))
    db.execute(
        audit.insert().values(
            action="local-cli.promote",
            resource_type="user",
            resource_id=uid,
            trace_id=uuid4().hex,
            redacted_changes={"role": "admin", "actor": "local-cli"},
        )
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--seed", action="store_true")
    group.add_argument("--promote", metavar="REGISTERED_EMAIL")
    args = parser.parse_args()
    settings = Settings()  # pyright: ignore[reportCallIssue]
    if (
        settings.postgres_host not in ("localhost", "127.0.0.1")
        or settings.environment != "development"
    ):
        parser.error("Local development only")
    with open_engine(settings).begin() as connection:
        if args.seed:
            calendar(connection)
        else:
            promote(connection, args.promote)
    print("Done")
