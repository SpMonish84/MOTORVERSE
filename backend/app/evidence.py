"""Add reviewed fields to untouched development fixtures only."""

from datetime import date

from sqlalchemy import Connection, select

from app.models import catalog as m

CHECKED = date(2026, 12, 23)
REVIEW = {
    "ferrari-296-gtb": (
        "296 GTB",
        None,
        "https://www.ferrari.com/content/dam/ferrari-fcom/old/pdf/CS_296_GTB_final_gbr.pdf",
        {"power_kw": 610, "displacement_cc": 2992, "zero_100_s": "2.9", "battery_kwh": "7.45"},
    ),
    "ferrari-sf90-stradale": (
        "SF90 Stradale",
        None,
        "https://cdn.ferrari.com/cms/network/media/pdf/pr_ferrari_sf90_stradale_gbr.pdf",
        {"zero_100_s": "2.5", "top_kmh": 340},
    ),
    "lamborghini-revuelto": (
        "Revuelto",
        None,
        "https://www.lamborghini.com/en-en/models/revuelto-models/revuelto",
        {"power_kw": 747, "zero_100_s": "2.5"},
    ),
    "bmw-r-1300-gs": (
        "R 1300 GS",
        2025,
        "https://www.press.bmwgroup.com/italy/article/attachment/T0448265IT/630648",
        {"power_kw": 107},
    ),
    "ducati-streetfighter-v4": (
        "Streetfighter V4",
        2025,
        "https://www.ducati.com/gb/en/bikes/streetfighter/streetfighter-v4/engine",
        {"power_kw": "157.4", "torque_nm": 120},
    ),
}


def enrich(db: Connection) -> int:
    v = m.vehicles.c
    count = 0
    for slug, (name, year, url, fields) in REVIEW.items():
        row = db.execute(
            select(v.id)
            .where(
                v.slug == slug,
                v.name == name,
                v.variant.is_(None),
                v.model_year.is_(None),
                v.source_url.is_(None),
                v.verification == "incomplete",
                v.revision == 1,
                v.created_at == v.updated_at,
                ~select(m.specs.c.id).where(m.specs.c.vehicle_id == v.id).exists(),
            )
            .with_for_update()
        ).scalar_one_or_none()
        if row:
            db.execute(
                m.specs.insert().values(
                    vehicle_id=row, checked_on=CHECKED, source_url=url, **fields
                )
            )
            db.execute(
                m.vehicles.update()
                .where(v.id == row)
                .values(
                    verification="partial",
                    variant=name,
                    model_year=year,
                    checked_on=CHECKED,
                    source_url=url,
                )
            )
            count += 1
    return count
