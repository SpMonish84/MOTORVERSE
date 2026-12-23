"""Development fixtures. Existing records are never updated."""

import argparse
import re
from datetime import date
from uuid import UUID

from sqlalchemy import Connection, select
from sqlalchemy.dialects.postgresql import insert

from app.core.config import Settings
from app.core.database import open_engine
from app.models import catalog as m

DATA = """Porsche|911 GT3 RS|sports
Porsche|911 Turbo S|sports
Nissan|GT-R Nismo|sports
Toyota|GR Supra|sports
Ferrari|296 GTB|supercar
Lamborghini|Revuelto|supercar
McLaren|750S|supercar
Ferrari|SF90 Stradale|supercar
Bugatti|Chiron|hypercar
Koenigsegg|Jesko|hypercar
Pagani|Utopia|hypercar
Mercedes-AMG|ONE|hypercar
BMW|M5|luxury
Mercedes-AMG|GT|sports
Bentley|Continental GT|luxury
Rimac|Nevera|electric
Porsche|Taycan Turbo GT|electric
Lotus|Evija|electric
Demo|Formula 1 racing vehicle|formula-1
Demo|Le Mans Hypercar|endurance
BMW|S 1000 RR|superbike
Ducati|Panigale V4|superbike
Yamaha|YZF-R1|superbike
Kawasaki|Ninja ZX-10R|superbike
Honda|CBR1000RR-R Fireblade|superbike
Kawasaki|Ninja H2R|track
Suzuki|Hayabusa|hyperbike
Ducati|Streetfighter V4|naked
KTM|1390 Super Duke R|naked
Yamaha|MT-10|naked
BMW|R 1300 GS|adventure
Ducati|Multistrada V4|adventure
Harley-Davidson|Fat Boy|cruiser
Royal Enfield|Continental GT 650|cafe-racer
Ducati|Desmosedici GP|motogp
Yamaha|YZR-M1|motogp
Honda|RC213V|motogp
KTM|RC16|motogp
Ducati|WorldSBK competition motorcycle|worldsbk
BMW|WorldSBK competition motorcycle|worldsbk"""

SOURCES = {
    "911 GT3 RS": (
        "https://newsroom.porsche.com/en/2022/products/porsche-911-gt3-rs-world-premiere-29177.html",
        None,
        {"power_kw": 386, "top_kmh": 296, "zero_100_s": "3.2"},
    ),
    "Panigale V4": (
        "https://media.ducati.com/dam/MY25_Panigale_V4_EU_UC662332.pdf",
        2025,
        {
            "power_kw": "158.9",
            "displacement_cc": 1103,
            "compression_ratio": 14,
            "engine_configuration": "90° V4",
        },
    ),
    "S 1000 RR": (
        "https://www.press.bmwgroup.com/italy/article/attachment/T0448265IT/630648",
        2025,
        {"power_kw": 154},
    ),
}
CHECKED = date(2026, 12, 23)


def slugify(value: str) -> str:
    return re.sub("[^a-z0-9]+", "-", value.lower())


def reference(db: Connection, table: m.sa.Table, name: str, **values: str) -> UUID:
    slug = slugify(name)
    db.execute(insert(table).values(name=name, slug=slug, **values).on_conflict_do_nothing())
    return db.execute(select(table.c.id).where(table.c.slug == slug)).scalar_one()


def choices(db: Connection, vehicle: UUID, kind: str) -> None:
    extras = []
    for group in ["paint" if kind == "car" else "fairing", "wheels"]:
        for code, cost in [("standard", 0), ("sport", 25000 if group == "wheels" else 10000)]:
            oid = db.execute(
                insert(m.options)
                .values(
                    vehicle_id=vehicle,
                    group_key=group,
                    code=code,
                    delta_cents=cost,
                    target_node=group,
                    material=code,
                    is_default=not cost,
                    active=True,
                )
                .returning(m.options.c.id)
            ).scalar_one()
            if cost:
                extras.append(oid)
    db.execute(
        insert(m.conflicts).values(vehicle_id=vehicle, first_id=min(extras), second_id=max(extras))
    )


def seed(db: Connection) -> int:
    added = 0
    races = {
        k: reference(db, m.series, k) for k in ["formula-1", "endurance", "motogp", "worldsbk"]
    }
    db.execute(
        insert(m.dealers)
        .values(name="Demo Studio", city="Pune", timezone="Asia/Kolkata")
        .on_conflict_do_nothing()
    )
    for number, line in enumerate(DATA.splitlines()):
        brand, name, category = line.split("|")
        kind = "car" if number < 20 else "bike"
        race = category in races or category == "track"
        flagship = name in {"911 GT3 RS", "Panigale V4"}
        source, year, metrics = SOURCES.get(name, (None, None, {}))
        price = (10000000 if kind == "car" else 2000000) if flagship else None
        vehicle = db.execute(
            insert(m.vehicles)
            .values(
                brand_id=reference(db, m.brands, brand),
                category_id=reference(db, m.categories, category, kind=kind),
                series_id=races.get(category),
                slug=slugify(brand + " " + name),
                name=name,
                kind=kind,
                model_year=year,
                variant=name if source else None,
                source_url=source,
                checked_on=CHECKED if source else None,
                verification="partial" if source else "incomplete",
                competition_only=race,
                road_legal=False if race else True if flagship else None,
                test_drive=flagship and kind == "car",
                test_ride=flagship and kind == "bike",
                configurable=flagship,
                featured=flagship,
                published=True,
                revision=1,
                fuel="electric" if category == "electric" else None,
                base_cents=price,
                currency="USD" if flagship else None,
                demo_price=flagship,
            )
            .on_conflict_do_nothing()
            .returning(m.vehicles.c.id)
        ).scalar_one_or_none()
        if not vehicle:
            continue
        added += 1
        if source:
            db.execute(
                insert(m.specs).values(
                    vehicle_id=vehicle, source_url=source, checked_on=CHECKED, **metrics
                )
            )
        if flagship:
            choices(db, vehicle, kind)
    return added


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--development", required=True, action="store_true")
    parser.parse_args()
    settings = Settings()  # pyright: ignore[reportCallIssue]
    if (
        settings.postgres_host not in {"localhost", "127.0.0.1"}
        or settings.postgres_db != "motorverse_db"
        or settings.environment != "development"
    ):
        parser.error("Local development database required")
    engine = open_engine(settings)
    try:
        with engine.begin() as connection:
            count = seed(connection)
            from app.heritage import import_heritage

            count += import_heritage(connection)
            from app.evidence import enrich

            print(f"Reviewed {enrich(connection)} additional records")
        print(f"Added {count} vehicles")
    finally:
        engine.dispose()
