import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine

from app.evidence import enrich


@pytest.mark.parametrize(
    ("query", "expected"),
    [
        ("kind=car&brand=porsche&category=sports", 2),
        ("kind=bike&track=true", 7),
        ("kind=bike&road_legal=true", 1),
        ("kind=car&min_cents=1&max_cents=10000000", 1),
        ("kind=car&model=toyota-gr-supra", 1),
        ("q=Mercedes%20%20AMG", 2),
        ("q=g.t.-r%20nismo", 1),
        ("q=superbike", 5),
        ("q=%27%20or%201=1", 0),
        ("kind=car&category=motogp", 0),
        ("min_acceleration=3&max_acceleration=4", 1),
    ],
)
def test_discovery_filters(client: TestClient, query: str, expected: int):
    assert client.get("vehicles?" + query).json()["total"] == expected


@pytest.mark.parametrize(
    "query",
    [
        "sort=year;delete",
        "min_acceleration=10&max_acceleration=2",
        "sourced=nope",
        "q=" + "a" * 81,
        "size=49",
    ],
)
def test_invalid_filters(client: TestClient, query: str):
    assert client.get("vehicles?" + query).status_code == 422


def test_pages_and_facets(client: TestClient):
    for sort in ["recommended", "brand", "acceleration", "power"]:
        rows = [
            row
            for n in (1, 2)
            for row in client.get(f"vehicles?kind=car&sort={sort}&page={n}").json()["items"]
        ]
        assert len({r["id"] for r in rows}) == len(rows) == 20
        if sort == "power":
            assert rows[0]["power_kw"] and rows[-1]["power_kw"] is None
    facets = client.get("discovery/facets?kind=bike").json()
    assert facets["total"] == 20 and "motogp" in facets["choices"]["category"]
    ids = [rows[0]["id"], rows[1]["id"]]
    assert [
        v["id"] for v in client.post("discovery/selection", json={"ids": ids + ids}).json()
    ] == ids


def test_rank(client: TestClient):
    prefs = {
        "kind": "car",
        "purpose": "performance",
        "priority": "handling",
        "road": True,
        "mandatory": True,
        "budget": 10000000,
    }

    def ask(**kwargs):
        return client.post("discovery/recommend", json={**prefs, **kwargs}).json()

    assert ask() == ask() and ask()[0]["vehicle"]["slug"] == "porsche-911-gt3-rs"
    assert ask(budget=1) == []
    assert ask(kind="bike")[0]["vehicle"]["kind"] == "bike"
    assert client.post("discovery/recommend", json={**prefs, "budget": None}).status_code == 422
    assert all(r["vehicle"]["competition_only"] is False for r in ask(road=False, mandatory=False))
    assert any(
        r["vehicle"]["competition_only"]
        for r in ask(kind="bike", road=False, mandatory=False, purpose="track")
    )
    assert (
        client.post("discovery/recommend", json={**prefs, "category": "sports"}).status_code == 200
    )


def test_similar(client: TestClient):
    for slug in ["porsche-911-gt3-rs", "ferrari-296-gtb", "rimac-nevera", "ducati-desmosedici-gp"]:
        rows = client.get(f"vehicles/{slug}/similar").json()
        assert all(row["vehicle"]["slug"] != slug and row["reasons"] for row in rows)
        if slug == "porsche-911-gt3-rs":
            assert all(r["vehicle"]["road_legal"] for r in rows)
        else:
            assert rows


def test_enrichment(database: Engine):
    with database.connect() as db:
        assert enrich(db) == 5 and enrich(db) == 0
        db.rollback()
