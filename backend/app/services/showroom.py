"""Separate evidence sheets keep market and model-year boundaries intact."""

import json
from datetime import date
from pathlib import Path
from typing import Any, Literal

import sqlalchemy as sa
from pydantic import BaseModel, ConfigDict, Field, PositiveFloat
from sqlalchemy.orm import Session

from app.models import catalog as m
from app.repositories import catalog as repo
from app.schemas.catalog import Detail, Specs, Vehicle

REFERENCE = json.loads((Path(__file__).parents[1] / "showroom.json").read_text(encoding="utf8"))


class ResearchFields(Specs):
    model_config = ConfigDict(extra="forbid")
    clutch: str | None = None
    quickshifter: str | None = None
    wheels: str | None = None
    frame: str | None = None
    output_claim: str | None = None
    sprint_claim: str | None = None
    limited_kmh: PositiveFloat | None = None
    charging: str | None = None
    power_rpm: PositiveFloat | None = None
    transmission: str | None = None
    front_disc_mm: PositiveFloat | None = None
    rear_disc_mm: PositiveFloat | None = None
    torque_band: str | None = None
    output_basis: str | None = None
    power_bhp: PositiveFloat | None = None
    torque_rpm: PositiveFloat | None = None
    aerodynamics: str | None = None
    power_ps: PositiveFloat | None = None
    launch_control: str | None = None
    consumption: str | None = None
    wet_no_fuel_kg: PositiveFloat | None = None
    bore_mm: PositiveFloat | None = None
    stroke_mm: PositiveFloat | None = None
    electronics: str | None = None
    release_date: str | None = None
    season: PositiveFloat | None = None
    team: str | None = None
    riders: str | None = None
    results: str | None = None
    fuel_delivery: str | None = None
    front_travel_mm: PositiveFloat | None = None
    availability: str | None = None
    vva: str | None = None
    instrumentation: str | None = None
    traction_control: str | None = None
    modes: str | None = None


class Reference(BaseModel):
    title: str
    source: str = Field(pattern=r"^https://")
    checked: date = date(2026, 12, 30)


class Sheet(BaseModel):
    references: dict[str, Reference] = Field(default_factory=dict)
    variant: str | None = None
    published: date | None = None
    conflict: str | None = None
    status: Literal["partial", "context"] = "partial"
    title: str
    market: str
    year: int | None
    source: str
    checked: date
    fields: dict[str, int | float | str]


def research() -> dict[str, Sheet]:
    items = json.loads(Path(__file__).parents[1].joinpath("research.json").read_text("utf8"))
    result = {}
    for slug, item in items.items():
        fields = ResearchFields.model_validate(item.pop("fields")).model_dump(exclude_none=True)
        result[slug] = Sheet(
            **item,
            fields=fields,
            checked=date(2026, 12, 29),
            status="context" if not fields or "worldsbk-" in slug else "partial",
        )
    return result


RESEARCH = research()
SUPPLEMENTS = json.loads((Path(__file__).parents[1] / "supplements.json").read_text("utf8"))


def supplement(v: Detail, sheet: Sheet) -> None:
    item = SUPPLEMENTS.get(v.slug)
    if not item or (
        str(v.id),
        v.model_year,
        v.variant,
        sheet.variant,
        sheet.year,
        sheet.market,
        "competition" if v.competition_only else "production",
    ) != tuple(
        item[k]
        for k in (
            "vehicle_id",
            "catalogue_year",
            "catalogue_variant",
            "variant",
            "year",
            "market",
            "category",
        )
    ):
        return
    for group in item["references"]:
        reference = Reference(title=group["title"], source=group["source"])
        for key, value in group["fields"].items():
            if key not in sheet.fields:
                sheet.fields[key] = value
                sheet.references[key] = reference


class ArchiveCard(BaseModel):
    vehicle: Vehicle
    archive: dict[str, Any]
    power: float | None


class Showroom(BaseModel):
    archive: dict[str, Any] | None = None
    vehicle: Detail
    sheets: list[Sheet]


def query() -> sa.Select:
    return (
        repo.public.outerjoin(m.specs, repo.s.vehicle_id == repo.v.id)
        .outerjoin(m.heritage, m.heritage.c.vehicle_id == repo.v.id)
        .add_columns(
            m.heritage.c.record.label("archive"),
            *(repo.s[key] for key in [*m.NUMERIC, *m.TEXT]),
            repo.s.source_url.label("spec_source"),
            repo.s.checked_on.label("spec_date"),
        )
    )


def read(db: Session, kind: Literal["car", "bike"], slug: str) -> Showroom:
    return pack(repo.one(db, query().where(repo.v.kind == kind, repo.v.slug == slug)))


def pack(row: dict[str, Any]) -> Showroom:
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
    archive = row.get("archive")
    for sheet in sheets:
        sheet.variant = v.variant or v.name
    extra = RESEARCH.get(v.slug)
    if (
        extra
        and (not v.model_year or not extra.year or v.model_year == extra.year)
        and (
            not v.variant
            or (archive and archive["slug"] == v.slug and v.variant == archive["generation"])
            or v.variant == extra.variant
        )
    ):
        sheets = [extra.model_copy(deep=True)]
    elif archive and (archive.get("secondary") or "yamaha" not in archive["source"].split("/")[2]):
        sheets = [
            Sheet(
                title="Yamaha Motor - manufacturer directory",
                source="https://global.yamaha-motor.com/",
                variant=v.variant,
                market=archive["market"],
                year=None,
                checked=date(2026, 12, 29),
                fields={},
                status="context",
            )
        ]
    elif archive and not sheets:
        sheets.append(
            Sheet(
                title="Yamaha Motor - " + v.name,
                source=archive["source"],
                variant=v.variant,
                market=archive["market"],
                year=archive.get("sheetYear"),
                checked=date(2026, 12, 23),
                fields={},
                status="context",
            )
        )
    elif archive and sheets:
        sheets[0].title = "Yamaha Motor - " + v.name
        sheets[0].year = archive.get("sheetYear")
        sheets[0].market = archive["market"]
        sheets[0].fields.update(archive["metrics"])
    if sheets:
        supplement(v, sheets[0])
    return Showroom(vehicle=v, sheets=sheets, archive=archive)


def compact(row: dict[str, Any]) -> Specs:
    return primary_specs(pack(row))


def primary_specs(data: Showroom) -> Specs:
    sheets = data.sheets
    if not sheets:
        return Specs()
    sheet = sheets[0]
    return Specs.model_validate(
        dict(sheet.fields, source_url=sheet.source, checked_on=sheet.checked)
    )
