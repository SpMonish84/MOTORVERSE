"""Separate evidence sheets keep market and model-year boundaries intact."""

import json
from datetime import date
from pathlib import Path
from typing import Literal

from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.models import catalog as m
from app.repositories import catalog as repo
from app.schemas.catalog import Detail, Specs

REFERENCE = json.loads((Path(__file__).parents[1] / "showroom.json").read_text(encoding="utf8"))


class Sheet(BaseModel):
    title: str
    market: str
    year: int | None
    source: str
    checked: date
    fields: dict[str, float | str]


class Showroom(BaseModel):
    vehicle: Detail
    sheets: list[Sheet]


def read(db: Session, kind: Literal["car", "bike"], slug: str) -> Showroom:
    query = (
        repo.public.outerjoin(m.specs, repo.s.vehicle_id == repo.v.id)
        .add_columns(
            *(repo.s[key] for key in [*m.NUMERIC, *m.TEXT]),
            repo.s.source_url.label("spec_source"),
            repo.s.checked_on.label("spec_date"),
        )
        .where(repo.v.kind == kind, repo.v.slug == slug)
    )
    row = repo.one(db, query)
    v = Detail.model_validate(row)
    sheets: list[Sheet] = []
    ref = REFERENCE.get(v.name)
    if row["spec_source"] and row["spec_date"] and v.verification in ("partial", "verified"):
        matched = (
            ref
            and v.variant == v.name
            and ref["base_source"] == row["spec_source"]
            and v.model_year == ref["base_year"]
        )
        fields = Specs.model_validate(row).model_dump(
            exclude_none=True, exclude={"source_url", "checked_on"}
        )
        sheets.append(
            Sheet(
                title=ref["base_title"] if matched else "Catalogue reference",
                market=ref["base_market"] if matched else "Unconfirmed",
                year=v.model_year,
                source=row["spec_source"],
                checked=row["spec_date"],
                fields=fields,
            )
        )
        if ref and matched:
            if ref["source"] == row["spec_source"] and ref["year"] == v.model_year:
                for k, val in ref["fields"].items():
                    sheets[0].fields.setdefault(k, val)
            else:
                sheets.append(Sheet(**ref, checked=date(2026, 12, 23)))
    return Showroom(vehicle=v, sheets=sheets)
