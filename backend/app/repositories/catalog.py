from collections.abc import Iterator
from typing import Any
from uuid import UUID

import sqlalchemy as sa
from fastapi import HTTPException, Request
from sqlalchemy.orm import Session

from app.models import catalog as m
from app.schemas.catalog import Filters, Page


def session(request: Request) -> Iterator[Session]:
    with Session(
        request.app.state.engine.execution_options(isolation_level="REPEATABLE READ")
    ) as db:
        yield db


v, b, c, s = m.vehicles.c, m.brands.c, m.categories.c, m.specs.c
public = (
    sa.select(m.vehicles, b.slug.label("brand"), c.slug.label("category"))
    .select_from(m.vehicles.join(m.brands).join(m.categories))
    .where(v.published, v.archived_at.is_(None))
)


def one(db: Session, query: sa.Select) -> dict[str, Any]:
    item = db.execute(query).mappings().one_or_none()
    if item is None:
        raise HTTPException(404, "Record not found")
    return dict(item)


def paginate(db: Session, query: sa.Select, p: Page) -> dict[str, Any]:
    total = db.scalar(sa.select(sa.func.count()).select_from(query.order_by(None).subquery()))
    rows = db.execute(query.limit(p.size).offset((p.page - 1) * p.size)).mappings().all()
    return {"total": total, "page": p.page, "size": p.size, "items": rows}


def listing(db: Session, p: Filters) -> dict[str, Any]:
    query = public
    if p.q:
        query = query.where(
            sa.or_(
                *(
                    col.icontains(p.q, autoescape=True)
                    for col in [
                        v.name,
                        b.name,
                        v.slug,
                        v.variant,
                        v.short_description,
                        sa.func.concat(b.name, " ", v.name),
                    ]
                )
            )
        )
    for col, value in [
        (b.slug, p.brand),
        (c.slug, p.category),
        (v.fuel, p.fuel),
        (v.transmission, p.transmission),
    ]:
        if value is not None:
            query = query.where(sa.func.lower(col) == value.lower())
    for col, val in [
        (v.kind, p.kind),
        (v.model_year, p.year),
        (v.road_legal, p.road_legal),
        (v.configurable, p.configurable),
        (v.featured, p.featured),
    ]:
        if val is not None:
            query = query.where(col == val)
    if "power" in p.sort or any(
        x is not None for x in (p.min_cc, p.max_cc, p.min_power, p.max_power)
    ):
        query = query.outerjoin(m.specs, s.vehicle_id == v.id)
    for column, low, high in [
        (v.base_cents, p.min_cents, p.max_cents),
        (s.power_kw, p.min_power, p.max_power),
        (s.displacement_cc, p.min_cc, p.max_cc),
    ]:
        if low is not None:
            query = query.where(column >= low)
        if high is not None:
            query = query.where(column <= high)
    key = {"price": v.base_cents, "name": v.name, "power": s.power_kw, "year": v.model_year}[
        p.sort.lstrip("-")
    ]
    order = key.desc() if p.sort.startswith("-") else key.asc()
    return paginate(db, query.order_by(order.nulls_last(), v.id), p)


def choices(db: Session, vid: UUID) -> dict[str, Any]:
    o = m.options.c
    x = m.conflicts.c
    options = (
        db.execute(
            sa.select(m.options).where(o.vehicle_id == vid, o.active).order_by(o.group_key, o.code)
        )
        .mappings()
        .all()
    )
    ids = {row.id for row in options}
    pairs = db.execute(sa.select(x.first_id, x.second_id).where(x.vehicle_id == vid)).all()
    return {"options": options, "conflicts": [(a, b) for a, b in pairs if a in ids and b in ids]}
