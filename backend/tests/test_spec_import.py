import json
from typing import Literal
from uuid import uuid4

import pytest

from app.spec_import import Identity, stage


def sample(category: Literal["production", "competition", "demo"] = "production"):
    target = Identity(
        vehicle_id=uuid4(),
        slug="unit-test",
        catalogue_variant=None,
        variant="Test",
        model_year=None,
        market="Test",
        category=category,
    )
    row = dict(
        target.model_dump(mode="json"),
        source="https://example.test/spec",
        title="Fixture",
        accessed="2026-12-30",
        fields={
            "power_kw": {
                "status": "verified",
                "original": 1,
                "unit": "PS",
                "definition": "engine",
                "qualifier": "over",
            },
            "wet_kg": {
                "status": "supported_estimate",
                "original": 1,
                "unit": "lb",
                "definition": "wet",
            },
            "dry_kg": {"status": "unpublished", "definition": "dry"},
            "msrp": {"status": "not_applicable", "definition": "retail"},
        },
    )
    return target, row


def test_review_only():
    target, row = sample()
    fields = stage(json.dumps([row]), [target])[0]["fields"]
    assert fields["power_kw"]["normalized"] == "0.73549875"
    assert fields["power_kw"]["qualifier"] == "over"
    assert fields["wet_kg"]["normalized"] == "0.45359237"
    assert "normalized" not in fields["dry_kg"]
    with pytest.raises(ValueError):
        stage(json.dumps([row, row]), [target])
    with pytest.raises(ValueError):
        stage('[{"fields":{},"fields":{}}]', [target])
    row["fields"] = {"power_kw": dict(row["fields"]["power_kw"], status="conflicting")}
    other = dict(row, source="https://example.test/second")
    assert len(stage(json.dumps([row, other]), [target])) == 2


@pytest.mark.parametrize(
    "change",
    [
        {"vehicle_id": str(uuid4())},
        {"variant": "Other"},
        {"catalogue_variant": "Test"},
        {"slug": "other"},
        {"market": "Other"},
        {"model_year": 2020},
        {"source": "http://example.test"},
    ],
)
def test_identity(change):
    target, row = sample()
    with pytest.raises(ValueError):
        stage(json.dumps([dict(row, **change)]), [target])


@pytest.mark.parametrize(
    "change",
    [{"original": ""}, {"original": 0}, {"unit": "hp"}, {"unit": "kg"}, {"status": "unknown"}],
)
def test_bad_cells(change):
    target, row = sample()
    row["fields"]["power_kw"].update(change)
    with pytest.raises(ValueError):
        stage(json.dumps([row]), [target])


@pytest.mark.parametrize("category", ["production", "competition", "demo"])
def test_price(category):
    target, row = sample(category)
    row["fields"]["ex_showroom"] = {
        "status": "verified",
        "original": 1,
        "unit": "INR",
        "definition": "ex-showroom",
    }
    if category == "production":
        assert (
            stage(json.dumps([row]), [target])[0]["fields"]["ex_showroom"]["normalized_unit"]
            == "INR"
        )
    else:
        with pytest.raises(ValueError):
            stage(json.dumps([row]), [target])
