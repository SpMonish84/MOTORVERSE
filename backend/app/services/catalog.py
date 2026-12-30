from typing import Any
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models import catalog as m
from app.repositories import catalog as repo
from app.schemas.catalog import Compare, Preview, Row
from app.services import concepts, showroom


def distinct(ids: list[UUID]) -> None:
    if len(ids) != len(set(ids)):
        raise HTTPException(422, "Duplicate identifiers")


def quote(db: Session, p: Preview) -> dict[str, Any]:
    distinct(p.option_ids)
    fixture = concepts.lookup(p.vehicle_id)
    vehicle = fixture or repo.one(db, repo.public.where(repo.v.id == p.vehicle_id))
    if not vehicle["configurable"]:
        raise HTTPException(422, "Configurator unavailable")
    if vehicle["revision"] != p.revision:
        raise HTTPException(409, "Refresh options")
    if vehicle["currency"] != "USD" or vehicle["base_cents"] is None:
        raise HTTPException(422, "Price unavailable")
    data = fixture or repo.choices(db, p.vehicle_id)
    options = data["options"]
    chosen = {o.group_key: o for o in options if o.is_default}
    explicit = [o for o in options if o.id in p.option_ids]
    if len({o.group_key for o in explicit}) != len(p.option_ids):
        raise HTTPException(422, "Invalid or mutually exclusive choices")
    chosen.update({o.group_key: o for o in explicit})
    ids = {o.id for o in chosen.values()}
    if (
        not ids
        or len(ids) != len({o.group_key for o in options})
        or any(a in ids and b in ids for a, b in data["conflicts"])
    ):
        raise HTTPException(422, "Incomplete or incompatible options")
    return {
        "revision": p.revision,
        "base_cents": vehicle["base_cents"],
        "demo_price": vehicle["demo_price"],
        "currency": vehicle["currency"],
        "lines": list(chosen.values()),
        "rules": data.get("rules", []),
        "total_cents": vehicle["base_cents"] + sum(o.delta_cents for o in chosen.values()),
    }


def compare(db: Session, p: Compare) -> dict[str, Any]:
    distinct(p.ids)
    found = {row.id: row for row in db.execute(repo.public.where(repo.v.id.in_(p.ids))).mappings()}
    if len(found) != len(p.ids):
        raise HTTPException(404, "Record not found")
    entries = {
        row.id: showroom.pack(dict(row))
        for row in db.execute(showroom.query().where(repo.v.id.in_(p.ids))).mappings()
    }
    records = []
    for vid in p.ids:
        spec = showroom.primary_specs(entries[vid])
        record = spec.model_dump()
        record["transmission"] = found[vid].transmission
        for basis, mass in [("kerb", spec.kerb_kg), ("dry", spec.dry_kg)]:
            record[basis + "_kw_per_t"] = (
                round(spec.power_kw * 1000 / mass, 2) if mass and spec.power_kw else None
            )
        records.append(record)
    rows = []
    units = {
        "kw": "kW",
        "nm": "Nm",
        "kmh": "km/h",
        "kwh": "kWh",
        "l": "L",
        "t": "kW/t",
        "cc": "cm³",
        "mm": "mm",
        "kg": "kg",
        "s": "s",
        "km": "km",
        "rpm": "rpm",
        "min": "min",
        "m": "m",
    }
    power_bases = {
        (sheet.fields.get("power_standard"), sheet.fields.get("output_basis"))
        for entry in entries.values()
        for sheet in entry.sheets[:1]
    }
    same_class = len({v.competition_only for v in found.values()}) == 1 and not any(
        v.slug.startswith("demo-") for v in found.values()
    )
    for key in m.NUMERIC + m.TEXT + ["transmission", "kerb_kw_per_t", "dry_kw_per_t"]:
        values = [r[key] for r in records]
        valid = [x for x in values if x is not None]
        comparable = same_class and len(valid) == len(records)
        if key == "power_kw" or key.endswith("_kw_per_t"):
            comparable = comparable and len(power_bases) == 1 and all(next(iter(power_bases)))
        if key == "range_km":
            standards = {r["range_standard"] for r in records if r[key] is not None}
            comparable = comparable and len(standards) == 1 and None not in standards
        rows.append(
            Row(
                key=key,
                unit=units.get(key.split("_")[-1]),
                values=values,
                comparable=comparable,
                different=len(set(valid)) > 1 if comparable else None,
            )
        )
    return {"vehicles": [found[i] for i in p.ids], "rows": rows}
