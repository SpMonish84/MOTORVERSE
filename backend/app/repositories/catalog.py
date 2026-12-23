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
    window = query.add_columns(sa.func.count().over().label("_total"))
    rows = db.execute(window.limit(p.size).offset((p.page - 1) * p.size)).mappings().all()
    total = rows[0]["_total"] if rows else 0
    if not rows and p.page > 1:
        total = db.scalar(sa.select(sa.func.count()).select_from(query.order_by(None).subquery()))
    return {"total": total, "page": p.page, "size": p.size, "items": rows}


summary = public.outerjoin(m.specs, s.vehicle_id == v.id).add_columns(
    s.power_kw, s.torque_nm, s.displacement_cc, s.zero_100_s
)


def listing(db: Session, p: Filters) -> dict[str, Any]:
    query = summary
    if p.sourced is not None:
        query = query.where(s.id.is_not(None) if p.sourced else s.id.is_(None))
    if p.q:
        import re

        compact = re.sub("[^a-z0-9]", "", p.q.lower())
        normalized = sa.func.regexp_replace(
            sa.func.lower(sa.func.concat(b.name, v.name, v.variant, c.name)), "[^a-z0-9]", "", "g"
        )
        term = " ".join(p.q.split())
        query = query.where(
            sa.or_(
                normalized.contains(compact) if compact else sa.false(),
                *(
                    col.icontains(term, autoescape=True)
                    for col in [
                        v.name,
                        b.name,
                        c.name,
                        v.slug,
                        v.variant,
                        v.short_description,
                        sa.func.concat(b.name, " ", v.name),
                    ]
                ),
            )
        )
    for col, value in [
        (b.slug, p.brand),
        (v.slug, p.model),
        (c.slug, p.category),
        (v.fuel, p.fuel),
        (v.transmission, p.transmission),
    ]:
        if value is not None:
            query = query.where(sa.func.lower(col) == value.lower())
    for col, val in [
        (v.kind, p.kind),
        (v.competition_only, p.track),
        (v.model_year, p.year),
        (v.road_legal, p.road_legal),
        (v.configurable, p.configurable),
        (v.featured, p.featured),
    ]:
        if val is not None:
            query = query.where(col == val)
    for column, low, high in [
        (v.base_cents, p.min_cents, p.max_cents),
        (s.power_kw, p.min_power, p.max_power),
        (s.displacement_cc, p.min_cc, p.max_cc),
        (s.zero_100_s, p.min_acceleration, p.max_acceleration),
    ]:
        if low is not None:
            query = query.where(column >= low)
        if high is not None:
            query = query.where(column <= high)
    if p.sort == "recommended":
        return paginate(
            db, query.order_by(v.featured.desc(), s.id.is_not(None).desc(), v.name, v.id), p
        )
    key = {
        "brand": b.name,
        "acceleration": s.zero_100_s,
        "price": v.base_cents,
        "name": v.name,
        "power": s.power_kw,
        "year": v.model_year,
    }[p.sort.lstrip("-")]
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
