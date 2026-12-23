"""Evidence-based ranking. All constraints run before ORDER BY and LIMIT."""

from typing import Any, Literal
from uuid import UUID

from fastapi import HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.repositories import catalog as repo
from app.repositories.catalog import b, c, s, v
from app.schemas.catalog import Money, Slug, Strict, Vehicle


class Preferences(Strict):
    kind: Literal["car", "bike", "both"]
    budget: Money | None = None
    mandatory: bool = False
    road: bool = False
    purpose: Literal["daily", "weekend", "touring", "performance", "track", "luxury", "adventure"]
    priority: Literal[
        "performance", "comfort", "practicality", "efficiency", "technology", "handling"
    ]
    category: Slug | None = None


class Match(BaseModel):
    vehicle: Vehicle
    reasons: list[str]


class Facets(BaseModel):
    total: int
    choices: dict[str, list[str]]
    ranges: dict[str, list[float]]


class Selection(Strict):
    ids: list[UUID] = Field(min_length=1, max_length=48)


PURPOSE = {
    "daily": ["electric", "naked"],
    "weekend": ["sports", "superbike", "cafe-racer", "cruiser"],
    "touring": ["luxury", "adventure", "cruiser"],
    "performance": ["sports", "supercar", "hypercar", "superbike", "hyperbike"],
    "track": ["track", "motogp", "worldsbk", "formula-1", "endurance"],
    "luxury": ["luxury"],
    "adventure": ["adventure"],
}
PRIORITY = {
    "performance": PURPOSE["performance"],
    "comfort": PURPOSE["touring"],
    "practicality": PURPOSE["daily"],
    "efficiency": ["electric"],
    "technology": ["electric", "hypercar"],
    "handling": ["sports", "superbike", "naked"],
}


def facets(db: Session, kind: str) -> Facets:
    rows = repo.summary.where(v.kind == kind).subquery()
    choices = {
        "category": "category",
        "brand": "brand",
        "year": "model_year",
        "fuel": "fuel",
        "transmission": "transmission",
        "model": "slug",
    }
    metrics = {
        "cents": "base_cents",
        "power": "power_kw",
        "cc": "displacement_cc",
        "acceleration": "zero_100_s",
    }
    values = (
        db.execute(
            select(
                func.count().label("total"),
                *[
                    func.array_agg(rows.c[col].distinct()).label(key)
                    for key, col in choices.items()
                ],
                *[
                    op(rows.c[col]).label(prefix + key)
                    for key, col in metrics.items()
                    for op, prefix in [(func.min, "lo"), (func.max, "hi")]
                ],
            ).select_from(rows)
        )
        .mappings()
        .one()
    )
    return Facets(
        total=values.total,
        choices={k: sorted(str(x) for x in values[k] or [] if x is not None) for k in choices},
        ranges={
            k: [values["lo" + k], values["hi" + k]] for k in metrics if values["lo" + k] is not None
        },
    )


def ranked(db: Session, query: Any, rules: list[tuple[Any, int, str]]) -> list[Match]:
    weights = [case((condition, points), else_=0) for condition, points, _ in rules]
    scored = query.add_columns(*[w.label(f"rule{i}") for i, w in enumerate(weights)])
    result = db.execute(
        scored.order_by((weights[0] + sum(weights[1:])).desc(), v.slug).limit(6)
    ).mappings()
    matches = []
    for row in result:
        why = [
            label.format(**dict(row)) for i, (_, _, label) in enumerate(rules) if row[f"rule{i}"]
        ]
        if why:
            matches.append(Match(vehicle=Vehicle.model_validate(row), reasons=why))
    return matches


def recommend(db: Session, p: Preferences) -> list[Match]:
    if p.mandatory and p.budget is None:
        raise HTTPException(422, "A required budget needs a value")
    query = repo.summary
    if p.kind != "both":
        query = query.where(v.kind == p.kind)
    if p.road:
        query = query.where(v.road_legal.is_(True))
    elif p.purpose != "track":
        query = query.where(~v.competition_only)
    rules: list[tuple[Any, int, str]] = [
        (c.slug.in_(PURPOSE[p.purpose]), 4, "Purpose category: {category}"),
        (c.slug.in_(PRIORITY[p.priority]), 2, "Priority category: {category}"),
    ]
    if p.category:
        rules.append((c.slug == p.category, 5, "Preferred class: {category}"))
    if p.budget is not None:
        within = (v.currency == "USD") & (v.base_cents <= p.budget)
        if p.mandatory:
            query = query.where(within)
        rules.append((within, 3, "Within selected USD budget (demo)"))
    if p.road:
        rules.append((v.road_legal, 1, "Road eligible in catalogue"))
    return ranked(db, query, rules)


def similar(db: Session, slug: str) -> list[Match]:
    source = repo.one(db, repo.summary.where(v.slug == slug))
    query = repo.summary.where(
        v.id != source["id"],
        v.kind == source["kind"],
        v.competition_only == source["competition_only"],
    )
    if source["road_legal"] is True:
        query = query.where(v.road_legal.is_(True))
    rules: list[tuple[Any, int, str]] = [
        (c.slug == source["category"], 5, "Same category: {category}"),
        (b.slug == source["brand"], 3, "Same manufacturer: {brand}"),
    ]
    for column, key, points, label in [
        (s.power_kw, "power_kw", 2, "Power within 20%"),
        (v.base_cents, "base_cents", 2, "Price within 20%"),
    ]:
        if source[key]:
            near = func.abs(column - source[key]) * 5 <= source[key]
            if key == "base_cents":
                near = (
                    near
                    & (v.currency == source["currency"])
                    & (v.demo_price == source["demo_price"])
                )
            rules.append((near, points, label))
    if source["fuel"]:
        rules.append((v.fuel == source["fuel"], 2, "Same powertrain: {fuel}"))
    return ranked(db, query, rules)
