"""Add reviewed releases once, without taking ownership of existing catalogue entries."""

import json
from pathlib import Path
from uuid import NAMESPACE_URL, uuid5

from sqlalchemy import Connection
from sqlalchemy.dialects.postgresql import insert

from app.models import catalog as m


def import_heritage(db: Connection) -> int:
    from app.seed import CHECKED, reference

    count = 0
    for item in json.loads(Path(__file__).with_suffix(".json").read_text()):
        race = item["classification"] != "Production"
        gp = item["classification"] == "Prototype"
        slug = item["slug"]
        generation = item["generation"]
        if not generation.startswith(item["family"]):
            generation = item["family"] + " " + generation
        name = ("YZR-" if gp else "YZF-") + generation + " · " + item["market"]
        metrics = item["metrics"]
        vid = db.scalar(
            insert(m.vehicles)
            .values(
                id=uuid5(NAMESPACE_URL, "motorverse/motorcycles/" + slug),
                brand_id=reference(db, m.brands, "Yamaha"),
                category_id=reference(
                    db,
                    m.categories,
                    "motogp" if gp else "track" if race else "superbike",
                    kind="bike",
                ),
                series_id=reference(db, m.series, "motogp") if gp else None,
                kind="bike",
                slug=slug,
                name=name,
                variant=item["generation"],
                description=item["story"],
                model_year=item.get("sheetYear", item["year"]),
                source_url=item["source"],
                checked_on=CHECKED,
                verification="partial" if metrics else "incomplete",
                competition_only=race,
                road_legal=False if race else None,
                published=True,
                revision=1,
            )
            .on_conflict_do_nothing()
            .returning(m.vehicles.c.id)
        )
        if not vid:
            continue
        db.execute(insert(m.heritage).values(vehicle_id=vid, family=item["family"], record=item))
        if metrics:
            db.execute(
                insert(m.specs).values(
                    vehicle_id=vid,
                    source_url=item["source"],
                    checked_on=CHECKED,
                    **{k: v for k, v in metrics.items() if k in m.NUMERIC + m.TEXT},
                )
            )
        count += 1
    return count
