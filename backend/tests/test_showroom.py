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
    assert client.get("showrooms/car/lotus-evija").json()["sheets"] == []
    assert client.get("vehicles/bmw-s-1000-rr/similar").status_code == 200
