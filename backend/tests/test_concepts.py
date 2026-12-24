from uuid import uuid4

import pytest
from fastapi.testclient import TestClient


@pytest.mark.parametrize(
    ("slug", "base", "kit", "cost"),
    [("gt", 7200000, "Track", 34000), ("r-sport", 1250000, "Short black", 19000)],
)
def test_concept(client: TestClient, slug: str, base: int, kit: str, cost: int) -> None:
    fixture = client.get("configurations/concepts/" + slug).json()
    ids = {o["code"]: o["id"] for o in fixture["options"]}
    url = "configurations/preview"
    p = {"vehicle_id": fixture["id"], "option_ids": [], "revision": 1}
    standard = client.post(url, json=p).json()
    assert (
        standard["demo_price"] and standard["total_cents"] == base and standard["currency"] == "USD"
    )
    for extra in [
        [ids[kit]],
        [ids["Gloss"]] * 2,
        [ids["Gloss"], ids["Matte"]],
        [str(uuid4())],
        ["bad"],
    ]:
        assert client.post(url, json={**p, "option_ids": extra}).status_code == 422
    result = client.post(url, json={**p, "option_ids": [ids[kit], ids["Turbine"]]}).json()
    assert result["total_cents"] == base + 22500 + cost and result["rules"]
    assert client.post(url, json={**p, "currency": "INR"}).status_code == 422
    assert client.post(url, json={**p, "vehicle_id": str(uuid4())}).status_code == 404
    assert client.post(url, content="{}" * 40000).status_code == 413
    assert client.get("configurations/concepts/unknown").status_code == 404
