from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from threading import Barrier
from uuid import UUID, uuid4

import pytest
import sqlalchemy as sa
from sqlalchemy.exc import IntegrityError

from app.models import catalog as m


def test_capacity_and_eligibility(database: sa.Engine):
    hour = timedelta(hours=1)
    start = datetime.now(UTC).replace(minute=0, second=0, microsecond=0) + 24 * hour
    with database.begin() as db:
        dealer = db.execute(
            sa.select(m.dealers.c.id).where(
                m.dealers.c.name == "Demo Studio", m.dealers.c.city == "Pune"
            )
        ).scalar_one()
        users = [
            db.execute(
                m.users.insert()
                .values(
                    email_normalized=f"{i}@example.invalid",
                    display_name="test",
                    role="member",
                    password_hash="unused",
                )
                .returning(m.users.c.id)
            ).scalar_one()
            for i in range(2)
        ]
        slots = []
        for slug in ("porsche-911-gt3-rs", "ducati-panigale-v4", "kawasaki-ninja-h2r"):
            vid = db.execute(
                sa.select(m.vehicles.c.id).where(m.vehicles.c.slug == slug)
            ).scalar_one()
            slots.append(
                db.execute(
                    m.slots.insert()
                    .values(
                        dealership_id=dealer,
                        vehicle_id=vid,
                        starts_at=start,
                        ends_at=start + hour,
                        enabled=True,
                    )
                    .returning(m.slots.c.id)
                ).scalar_one()
            )
    barrier = Barrier(2, timeout=10)

    def book(user: UUID, slot: UUID, race: bool = False) -> None:
        with database.begin() as db:
            if race:
                barrier.wait()
            db.execute(
                m.bookings.insert().values(
                    user_id=user,
                    slot_id=slot,
                    starts_at=start,
                    request_key=uuid4(),
                    request_digest="test",
                )
            )

    def compete(user: UUID) -> str:
        try:
            book(user, slots[0], True)
            return "won"
        except IntegrityError as e:
            return str(getattr(e.orig, "sqlstate", None))

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(compete, users))
    assert sorted(results) == ["23505", "won"]
    winner = users[results.index("won")]
    with pytest.raises(IntegrityError):
        book(winner, slots[1])
    with database.begin() as db:
        db.execute(
            m.bookings.update()
            .where(m.bookings.c.slot_id == slots[0])
            .values(cancelled_at=sa.func.now())
        )
    book(winner, slots[0])
    with pytest.raises(IntegrityError) as exc:
        book(users[results.index("23505")], slots[2])
    assert getattr(exc.value.orig, "sqlstate", None) == "23514"
    with pytest.raises(IntegrityError), database.begin() as db:
        db.execute(m.vehicles.update().where(m.vehicles.c.competition_only).values(test_ride=True))
