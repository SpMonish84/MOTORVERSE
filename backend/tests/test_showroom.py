import pytest
from fastapi.testclient import TestClient
from sqlalchemy import event


@pytest.mark.parametrize(
    "path,code",
    [
        ("car/unknown", 404),
        ("bike/porsche-911-gt3-rs", 404),
        ("car/bmw-s-1000-rr", 404),
        ("truck/model", 422),
        ("car/a!b", 422),
    ],
)
def test_invalid_showroom(client: TestClient, path: str, code: int):
    assert client.get("showrooms/" + path).status_code == code


def test_evidence(client: TestClient):
    from app.main import app

    engine = app.state.engine
    calls: list[int] = []

    def count(*args: object):
        calls.append(1)

    event.listen(engine, "before_cursor_execute", count)
    try:
        result = client.get("showrooms/car/porsche-911-gt3-rs").json()
        assert len(calls) == 1
    finally:
        event.remove(engine, "before_cursor_execute", count)
    assert result["vehicle"]["verification"] == "partial"
    base, eu = result["sheets"]
    assert base["fields"]["power_kw"] == 386 and eu["fields"]["length_mm"] == 4572
    assert "length_mm" not in base["fields"]
    dated, undated = client.get("showrooms/bike/bmw-s-1000-rr").json()["sheets"]
    assert dated["year"] == 2025 and undated["year"] is None
    assert undated["fields"]["seat_height_mm"] == 832
    evija = client.get("showrooms/car/lotus-evija").json()["sheets"][0]
    assert evija["fields"]["limited_kmh"] == 350
    assert "top_kmh" not in evija["fields"]
    assert evija["fields"]["output_claim"] == "Over 2,000 PS"
    assert client.get("vehicles/bmw-s-1000-rr/similar").status_code == 200


def test_published_research(client: TestClient):
    from app.services.showroom import RESEARCH

    assert all(s.source.startswith("https://") for s in RESEARCH.values())
    assert RESEARCH["yamaha-m1-2021"].fields["output_claim"] == "Over 176 kW"
    assert "power_kw" not in RESEARCH["yamaha-m1-2021"].fields
    slugs = ["pagani-utopia", "lotus-evija"]
    sheets = [client.get("showrooms/car/" + s).json() for s in slugs]
    ids = [s["vehicle"]["id"] for s in sheets]
    assert client.post("compare/studio", json={"ids": ids}).json() == sheets
    rows = {r["key"]: r for r in client.post("compare", json={"ids": ids}).json()["rows"]}
    assert rows["dry_kw_per_t"]["values"] == [496.09, None]
    assert not rows["dry_kw_per_t"]["comparable"]
    assert client.get("vehicles/pagani-utopia/specifications").json()["power_kw"] == 635
