from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import Engine
from sqlalchemy.orm import Session

from app.api.v1.catalog import heritage, studio
from app.heritage import import_heritage
from app.schemas.catalog import Compare
from app.services.showroom import read, supplement


def test_archive(database: Engine, client: TestClient) -> None:
    with database.connect() as db:
        assert import_heritage(db) == 65
        assert import_heritage(db) == 0
        with Session(db) as session:
            records = heritage(session, "yamaha")
            assert len(records) == 65
            assert len(heritage(session, "yamaha", "m1")) == 8
            assert all(
                r.vehicle.competition_only and not r.vehicle.road_legal
                for r in heritage(session, "yamaha", "m1")
            )
            ids = [r.vehicle.id for r in records[-4:]][::-1]
            for n in range(2, 5):
                assert [r.vehicle.id for r in studio(session, Compare(ids=ids[:n]))] == ids[:n]
            entry = read(session, "bike", "yamaha-r1-2020")
            sheet = entry.sheets[0]
            assert str(sheet.fields["launch_price"]).startswith("JPY 2,365,000")
            assert sheet.references["launch_price"].source.startswith("https://")
            assert "power_kw" not in read(session, "bike", "yamaha-m1-2004").sheets[0].fields
            check = sheet.model_copy(update={"fields": {}, "references": {}})
            supplement(entry.vehicle.model_copy(update={"id": uuid4()}), check)
            supplement(entry.vehicle.model_copy(update={"model_year": 1999}), check)
            assert not check.fields
            check.fields["launch_price"] = "Existing"
            supplement(entry.vehicle, check)
            assert check.fields["launch_price"] == "Existing" and check.references
            editions = [e["id"] for r in records if r.archive for e in r.archive["editions"]]
            assert len(set(editions)) == len(editions) == 14
        db.rollback()
    for subset in (ids[:1], ids + ids[:1], ids[:1] * 2):
        assert (
            client.post("compare/studio", json={"ids": list(map(str, subset))}).status_code == 422
        )
    assert client.post("compare/studio", json={"ids": list(map(str, ids))}).status_code == 404
