from uuid import uuid4

import pytest
import sqlalchemy as sa
from fastapi.testclient import TestClient
from sqlalchemy import event

from app.main import app
from app.models import catalog as m
from app.seed import seed

CAR = "vehicles/porsche-911-gt3-rs"
BIKE = "vehicles/ducati-panigale-v4"


@pytest.mark.parametrize(
    ("path", "count"),
    [
        ("vehicles", 40),
        ("vehicles?brand=PORSCHE", 3),
        ("vehicles?category=superbike", 5),
        ("vehicles?max_cents=2000000", 1),
        ("vehicles?min_cents=3000000", 1),
        ("vehicles?kind=bike", 20),
        ("vehicles?fuel=electric", 3),
        ("vehicles?min_power=150&max_power=160", 2),
        ("vehicles?min_cc=1100&max_cc=1200", 1),
        ("vehicles?year=2025", 2),
        ("vehicles?configurable=true", 2),
        ("vehicles?road_legal=true", 2),
        ("search?q=911%20gt3", 1),
        ("search?q=%25", 0),
        ("vehicles/featured", 2),
        ("vehicles?transmission=unknown", 0),
        ("motorsport/series", 4),
        ("motorsport/circuits", 0),
        ("dealerships", 1),
    ],
)
def test_filters(client: TestClient, path: str, count: int):
    res = client.get(path)
    assert res.status_code == 200 and res.json()["total"] == count


@pytest.mark.parametrize(
    "params",
    ["size=49", "page=0", "sort=sql", "min_cc=10&max_cc=1", "foo=1", "kind=plane", "max_cents=-1"],
)
def test_invalid(client: TestClient, params: str):
    r = client.get("vehicles?" + params)
    assert r.status_code == 422 and r.json()["error"]["request_id"] == r.headers["x-request-id"]


def test_pages(client: TestClient):
    ids = []
    for n in range(1, 6):
        data = client.get(f"vehicles?page={n}&size=10&sort=-power").json()
        ids.extend(row["id"] for row in data["items"])
    assert len(set(ids)) == len(ids) == 40
    assert client.get("brands").json()["total"] > 10
    assert client.get("brands/ducati").json()["name"] == "Ducati"
    assert client.get("categories").json()["total"] > 10
    assert client.get(CAR + "/media").json() == []
    assert client.get(CAR + "/specifications").json()["power_kw"] == 386
    assert client.get("vehicles/unknown").status_code == 404
    assert client.get("vehicles/kawasaki-ninja-h2r").json()["test_ride"] is False
    assert client.post("compare", content="x" * 65537).status_code == 413


def test_prices(client: TestClient):
    car = client.get(CAR).json()
    opts = client.get(CAR + "/options").json()["options"]
    sport = [o["id"] for o in opts if not o["is_default"]]
    other = client.get(BIKE + "/options").json()["options"][0]["id"]
    url = "configurations/preview"
    data = {"vehicle_id": car["id"], "revision": 1, "option_ids": []}
    result = client.post(url, json=data).json()
    assert result["demo_price"] and result["total_cents"] == 10000000
    assert (
        client.post(url, json={**data, "option_ids": sport[:1]}).json()["total_cents"] == 10010000
    )
    for bad in [sport, sport[:1] * 2, [other], [o["id"] for o in opts[:2]]]:
        assert client.post(url, json={**data, "option_ids": bad}).status_code == 422
    assert client.post(url, json={**data, "total_cents": 0}).status_code == 422
    assert client.post(url, json={**data, "revision": 2}).status_code == 409


def test_compare(client: TestClient):
    ids = [client.get(x).json()["id"] for x in (BIKE, CAR, "vehicles/bugatti-chiron")]
    result = client.post("compare", json={"ids": ids}).json()
    assert [v["id"] for v in result["vehicles"]] == ids
    rows = {r["key"]: r for r in result["rows"]}
    assert rows["power_kw"]["values"] == [158.9, 386, None]
    assert not rows["power_kw"]["comparable"] and rows["power_kw"]["different"] is None
    assert not rows["dry_kw_per_t"]["comparable"]
    for bad in [ids[:1], ids[:1] * 2, ids * 2]:
        assert client.post("compare", json={"ids": bad}).status_code == 422
    assert client.post("compare", json={"ids": [ids[0], str(uuid4())]}).status_code == 404


def test_visibility_and_seed(database: sa.Engine, client: TestClient):
    with database.begin() as db:
        db.execute(
            m.vehicles.update()
            .where(m.vehicles.c.slug == "lotus-evija")
            .values(published=False, name="Private")
        )
        assert seed(db) == 0
    try:
        assert client.get("vehicles/lotus-evija").status_code == 404
        assert client.get("showrooms/car/lotus-evija").status_code == 404
        assert client.get("vehicles/lotus-evija/options").status_code == 404
        assert client.get("search?q=private").json()["total"] == 0
    finally:
        with database.begin() as db:
            db.execute(
                m.vehicles.update()
                .where(m.vehicles.c.slug == "lotus-evija")
                .values(published=True, name="Evija")
            )


def test_query_budget_and_weight_bases(database: sa.Engine, client: TestClient):
    car = client.get(CAR).json()["id"]
    bike = client.get(BIKE).json()["id"]
    with database.begin() as db:
        db.execute(m.specs.update().where(m.specs.c.vehicle_id == car).values(kerb_kg=1000))
        db.execute(m.specs.update().where(m.specs.c.vehicle_id == bike).values(dry_kg=200))
    statements = []

    def count(*args: object) -> None:
        statements.append(args[2])

    engine = app.state.engine
    event.listen(engine, "before_cursor_execute", count)
    try:
        assert len(client.get("vehicles?size=48").json()["items"]) == 40
        assert len(statements) == 1
        statements.clear()
        result = client.post("compare", json={"ids": [car, bike]}).json()
        assert len(statements) == 2
        rows = {row["key"]: row for row in result["rows"]}
        assert rows["kerb_kw_per_t"]["values"] == [386, None]
        assert rows["dry_kw_per_t"]["values"] == [None, 794.5]
        assert not rows["kerb_kw_per_t"]["comparable"]
    finally:
        event.remove(engine, "before_cursor_execute", count)
        with database.begin() as db:
            db.execute(
                m.specs.update()
                .where(m.specs.c.vehicle_id.in_([car, bike]))
                .values(kerb_kg=None, dry_kg=None)
            )


def test_inactive_option(database: sa.Engine, client: TestClient):
    vehicle = client.get(CAR).json()["id"]
    option = next(
        o["id"] for o in client.get(CAR + "/options").json()["options"] if not o["is_default"]
    )
    stmt = m.options.update().where(m.options.c.id == option)
    with database.begin() as db:
        db.execute(stmt.values(active=False))
    try:
        assert (
            client.post(
                "configurations/preview",
                json={"vehicle_id": vehicle, "revision": 1, "option_ids": [option]},
            ).status_code
            == 422
        )
    finally:
        with database.begin() as db:
            db.execute(stmt.values(active=True))
