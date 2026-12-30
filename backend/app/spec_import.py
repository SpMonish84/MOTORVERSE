"""Read-only review of structured workbook exports. No publication path."""

import argparse
import json
from datetime import date
from decimal import Decimal
from pathlib import Path
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, HttpUrl, ValidationError, model_validator
from sqlalchemy.orm import Session

from app.core.database import open_engine
from app.services.showroom import ResearchFields, Showroom, pack, query

# Original units map to a single base unit. Never merge different measurement bases.
UNITS = {
    "kW": {"kW": "1", "PS": "0.73549875", "bhp": "0.745699872", "hp (mechanical)": "0.745699872"},
    "kg": {"kg": "1", "lb": "0.45359237"},
    "mm": {"mm": "1", "in": "25.4", "cm": "10"},
    "cc": {"cc": "1", "cm³": "1", "L": "1000"},
    "Nm": {"Nm": "1", "lb-ft": "1.3558179483314"},
    "km/h": {"km/h": "1", "mph": "1.609344"},
    "L": {"L": "1", "US gal": "3.785411784"},
}
BASE = {
    "kw": "kW",
    "nm": "Nm",
    "kmh": "km/h",
    "kwh": "kWh",
    "l": "L",
    "ps": "PS",
    "bhp": "bhp",
    "ratio": "ratio",
    "gears": "count",
    "cylinders": "count",
    "season": "year",
}
PRICES = {"msrp", "ex_showroom", "launch_price"}
NUMERIC = {
    k
    for k, field in ResearchFields.model_json_schema()["properties"].items()
    if any(option.get("type") == "number" for option in field.get("anyOf", []))
}
NUMERIC.update({"wet_kg", "regulation_minimum_kg", "rear_travel_mm", "charge_kw"})
ALLOWED = (
    (set(ResearchFields.model_fields) - {"source_url", "checked_on"})
    | NUMERIC
    | PRICES
    | {
        "equipment",
        "power_standard",
        "colour",
        "edition",
        "emissions",
        "safety",
        "fuel_type",
        "drivetrain",
        "production_years",
    }
)


class Strict(BaseModel):
    model_config = ConfigDict(
        extra="forbid", strict=True, allow_inf_nan=False, hide_input_in_errors=True
    )


class Fact(Strict):
    status: Literal[
        "verified", "supported_estimate", "conflicting", "unpublished", "not_applicable"
    ]
    original: str | int | float | None = None
    unit: str | None = None
    qualifier: str | None = None
    definition: str = Field(min_length=1, pattern=r"\S")

    def normalize(self, key: str, commercial: bool) -> dict:
        if key not in ALLOWED:
            raise ValueError(f"Unsupported field {key}")
        output = self.model_dump()
        if self.status in {"unpublished", "not_applicable"}:
            if self.original is not None or self.unit or self.qualifier:
                raise ValueError(f"{key}: unavailable facts cannot carry values")
            return output
        if (
            isinstance(self.original, bool)
            or self.original is None
            or isinstance(self.original, str)
            and not self.original.strip()
        ):
            raise ValueError(f"{key}: omit blank cells")
        if key in PRICES:
            if (
                not commercial
                or not self.unit
                or not (
                    len(self.unit) == 3
                    and self.unit.isascii()
                    and self.unit.isalpha()
                    and self.unit.isupper()
                )
            ):
                raise ValueError("Price requires production model and currency")
            target = self.unit
        elif key in NUMERIC:
            suffix = key.split("_")[-1]
            target = BASE.get(suffix, suffix)
        else:
            if self.unit or not isinstance(self.original, str):
                raise ValueError(f"{key}: text required")
            return output
        factor = UNITS.get(target, {target: "1"}).get(self.unit or "")
        if (
            not factor
            or isinstance(self.original, str)
            or self.original <= 0
            or (target in {"count", "year"} and int(self.original) != self.original)
        ):
            raise ValueError(f"{key}: incompatible unit or value")
        output.update(
            normalized=str(Decimal(str(self.original)) * Decimal(factor)), normalized_unit=target
        )
        return output


class Identity(Strict):
    vehicle_id: UUID
    slug: str
    catalogue_variant: str | None
    variant: str
    model_year: int | None
    market: str
    category: Literal["production", "competition", "demo"]


class Group(Identity):
    source: HttpUrl
    title: str = Field(pattern=r"\S")
    accessed: date
    published: date | None = None
    fields: dict[str, Fact] = Field(min_length=1)

    @model_validator(mode="after")
    def check_source(self):
        if (
            self.source.scheme != "https"
            or self.source.username
            or self.source.password
            or (self.published and self.published > self.accessed)
        ):
            raise ValueError("Check source and dates")
        return self


def identities(data: list[Showroom]) -> list[Identity]:
    return [
        Identity(
            vehicle_id=d.vehicle.id,
            slug=d.vehicle.slug,
            catalogue_variant=d.vehicle.variant,
            variant=s.variant or d.vehicle.name,
            model_year=s.year,
            market=s.market,
            category="demo"
            if d.vehicle.slug.startswith("demo-")
            else "competition"
            if d.vehicle.competition_only
            else "production",
        )
        for d in data
        for s in d.sheets
    ]


def unique(pairs: list[tuple[str, object]]) -> dict:
    if len(dict(pairs)) != len(pairs):
        raise ValueError("Duplicate JSON key")
    return dict(pairs)


def stage(raw: str, targets: list[Identity]) -> list[dict]:
    rows = json.loads(raw, object_pairs_hook=unique)
    if not isinstance(rows, list) or not rows:
        raise ValueError("Expected an array of evidence groups")
    expected = [t.model_dump() for t in targets]
    seen: dict[tuple, str] = {}
    sources = set()
    result = []
    for index, row in enumerate(rows, 1):
        g = Group.model_validate_json(json.dumps(row, allow_nan=False))
        identity = g.model_dump(include=set(Identity.model_fields))
        if identity not in expected:
            raise ValueError(f"Group {index}: catalogue identity mismatch")
        fields = {}
        for key, fact in g.fields.items():
            ref = (tuple(identity.values()), key)
            if ref in seen and (fact.status != "conflicting" or seen[ref] != "conflicting"):
                raise ValueError(f"Group {index}: duplicate {key}")
            source_key = (ref, str(g.source))
            if source_key in sources:
                raise ValueError(f"Group {index}: duplicate source for {key}")
            sources.add(source_key)
            seen[ref] = fact.status
            fields[key] = fact.normalize(key, g.category == "production")
        result.append(dict(g.model_dump(mode="json"), fields=fields))
    return result


def main() -> None:
    from app.main import settings

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path, nargs="?")
    args = parser.parse_args()
    engine = open_engine(settings)
    try:
        with Session(engine) as db:
            targets = identities(
                [pack(dict(r)) for r in db.execute(query().order_by("slug")).mappings()]
            )
    finally:
        engine.dispose()
    folder = Path(__file__).resolve().parents[2] / ".cache"
    folder.mkdir(exist_ok=True)
    if args.export:
        try:
            result = stage(args.export.read_text("utf-8-sig"), targets)
        except (ValidationError, ValueError) as exc:
            parser.error(str(exc))
        path = folder / "spec-review.json"
    else:
        result = [t.model_dump(mode="json") for t in targets]
        path = folder / "spec-identities.json"
    if args.export and args.export.resolve() == path.resolve():
        parser.error("Keep the input separate from the review file")
    path.write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding="utf8")
    print(f"{len(result)} groups in {path.name}. No catalogue changes.")


if __name__ == "__main__":
    main()
