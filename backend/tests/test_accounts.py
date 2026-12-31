from datetime import timedelta
from itertools import count
from uuid import uuid4

import pytest
import sqlalchemy as sa
from fastapi.testclient import TestClient
from sqlalchemy import event

from app.main import app, settings
from app.models.catalog import sessions, users, vehicles


def credentials():
    return {"email": f"{uuid4()}@example.test", "password": "Az7!" + uuid4().hex[:10]}


def bootstrap(client):
    data = client.get("auth/csrf").json()
    client.headers.update({"Origin": settings.frontend_origin, "X-CSRF-Token": data["token"]})
    return data["account"]


phones = count(10)


def register(client):
    info = credentials()
    bootstrap(client)
    assert (
        client.post(
            "auth/register",
            json=dict(
                **info,
                display_name="Driver",
                phone=f"+120255501{next(phones)}",
                confirm=info["password"],
            ),
        ).status_code
        == 201
    )
    assert bootstrap(client)["email"] == info["email"]
    return info


def test_private_profile(deletion_client):
    import base64

    client = deletion_client
    assert client.get("account/profile").status_code == 401
    info = register(client)
    route = "account/profile"
    old = client.get(route).json()
    assert old["created_at"] and not old["details"]
    data = {"display_name": "Pilot", "details": {"city": "Pune", "portrait": "AAAA"}}
    assert client.post(route, json=data).status_code == 422
    data["details"]["portrait"] = base64.b64encode(bytes(96 * 96 * 4)).decode()
    assert (
        client.post(route, json=dict(data, details={"birth_date": "2999-01-01"})).status_code == 422
    )
    assert client.post(route, json=data).is_success
    assert client.get(route).json()["details"] == data["details"]
    assert "portrait" not in client.get("auth/csrf").text
    changed = dict(data, email=credentials()["email"], phone="+442079460123", details={})
    assert client.post(route, json=changed).status_code == 401
    assert client.post(route, json=dict(changed, current=info["password"])).is_success
    assert not client.get(route).json()["details"]
    assert client.post("auth/logout", json={}).is_success
    bootstrap(client)
    assert client.post("auth/login", json=dict(info, email=changed["phone"])).is_success
    assert bootstrap(client)["email"] == changed["email"]


def test_sessions(client, database):
    assert client.get("account").status_code == 401
    assert client.post("auth/login", json=credentials()).status_code == 403
    info = register(client)
    key = client.app.state.cookie
    old = client.cookies[key]
    assert client.post("account/profile", json={"display_name": "New"}).status_code == 200
    assert client.get("account").json()["display_name"] == "New"
    assert client.post("auth/logout", json={}).is_success
    client.cookies.set(key, old)
    assert client.get("account").status_code == 401
    client.cookies.clear()
    bootstrap(client)
    assert (
        client.post(
            "auth/register", json=dict(**info, display_name="Name", role="admin")
        ).status_code
        == 422
    )
    assert (
        client.post(
            "auth/register",
            json=dict(**info, display_name="Name", phone="+12025550180", confirm=info["password"]),
        ).status_code
        == 400
    )
    assert client.post("auth/login", json=dict(info, password=uuid4().hex)).status_code == 401
    assert client.post("auth/login", json=info).is_success
    bootstrap(client)
    previous = client.cookies[key]
    assert client.post(
        "account/password",
        json={"current": info["password"], "password": "Az7!" + uuid4().hex[:10]},
    ).is_success
    assert client.cookies[key] != previous
    bootstrap(client)
    assert client.post("auth/logout-all", json={}).is_success
    assert client.get("account").status_code == 401
    info = register(client)
    with database.begin() as db:
        db.execute(
            sessions.update()
            .where(
                sessions.c.user_id
                == sa.select(users.c.id)
                .where(users.c.email_normalized == client.get("account").json()["email"])
                .scalar_subquery()
            )
            .values(last_seen_at=sa.func.now() - timedelta(hours=1))
        )
    assert client.get("account").status_code == 401
    guest = client.get("auth/csrf")
    assert not guest.headers["set-cookie"].startswith(key + "=")
    assert guest.json()["account"] is None
    bootstrap(client)
    assert client.post("auth/login", json=info).is_success


def test_ownership(client, database):
    with database.connect() as db:
        vid = str(db.scalar(sa.select(vehicles.c.id).where(vehicles.c.published)))
    info = register(client)
    item = {"name": "Track", "slug": "gt", "code": "1.00100000001"}
    for code in ["2.00000000000", "1.00000000001", "1.90000000000"]:
        assert client.post("account/builds", json=dict(item, code=code)).status_code == 422
    assert client.post("account/builds", json=dict(item, total_cents=2)).status_code == 422
    for _ in range(2):
        assert client.post("account/import", json={"vehicles": [vid], "builds": [item]}).is_success
        assert client.post("account/garage/" + vid, json={}).is_success
    data = client.get("account").json()
    assert len(data["vehicles"]) == len(data["builds"]) == 1
    path = "account/builds/" + data["builds"][0]["id"]
    assert client.post(path + "/rename", json={"name": "Speed"}).is_success
    client.post("auth/logout", json={})
    register(client)
    assert client.post(path + "/delete", json={}).status_code == 404
    assert client.post(path + "/rename", json={"name": "Mine"}).status_code == 404
    client.post("account/garage/" + vid + "/remove", json={})
    assert not client.get("account").json()["vehicles"]
    client.post("auth/logout", json={})
    bootstrap(client)
    assert client.post("auth/login", json=info).is_success
    restored = bootstrap(client)
    assert restored["builds"][0]["name"] == "Speed" and restored["vehicles"][0]["id"] == vid
    assert client.post(path + "/delete", json={}).is_success


def test_throttle(client):
    bootstrap(client)
    data = credentials()
    for _ in range(5):
        assert client.post("auth/login", json=data).status_code == 401
    assert client.post("auth/login", json=data).status_code == 429


def test_cookie_policy_origin_and_revocation(client, monkeypatch):
    state = client.app.state
    monkeypatch.setitem(state._state, "secure", True)
    monkeypatch.setitem(state._state, "cookie", "__Host-mv_session")
    cookie = client.get("auth/csrf").headers["set-cookie"]
    for part in ("__Host-", "HttpOnly", "Secure", "SameSite=lax", "Path=/"):
        assert part in cookie
    monkeypatch.undo()
    client.cookies.clear()
    client.cookies.set(state.cookie, "malformed")
    assert client.get("account").status_code == 401
    client.cookies.clear()
    info = register(client)
    initial = client.cookies[state.cookie]
    assert (
        client.post("auth/logout", json={}, headers={"Origin": "https://invalid.test"}).status_code
        == 403
    )
    assert (
        client.post("auth/logout", json={}, headers={"X-CSRF-Token": "a" * 64}).status_code == 403
    )
    client.cookies.clear()
    bootstrap(client)
    assert client.post("auth/login", json=info).is_success
    bootstrap(client)
    assert client.get("account").headers["cache-control"] == "no-store"
    assert client.post("auth/logout-all", json={}).is_success
    client.cookies.clear()
    client.cookies.set(state.cookie, initial)
    assert client.get("account").status_code == 401


def test_new_password_rules_and_legacy_login(client, database):
    from app.services.accounts import hasher

    data = credentials()
    legacy = uuid4().hex
    with database.begin() as db:
        db.execute(
            users.insert().values(
                email_normalized=data["email"],
                role="member",
                display_name="Legacy",
                password_hash=hasher.hash(legacy),
            )
        )
    bootstrap(client)
    for password in (
        "Ab1!xyz",
        "Ab1!abcdefghijkl",
        "ab1!abcd",
        "AB1!ABCD",
        "Abc!abcd",
        "Ab12abcd",
        "Ab12 abc",
    ):
        assert (
            client.post(
                "auth/register",
                json=dict(
                    **credentials() | {"password": password},
                    display_name="Driver",
                    phone="+12025550188",
                    confirm=password,
                ),
            ).status_code
            == 422
        )
    assert client.post("auth/login", json=dict(data, password=legacy)).is_success
    bootstrap(client)
    for password in ("Ab1!xyz", "Ab1!abcdefghijkl", "ab1!abcd", "AB1!ABCD", "Abc!abcd", "Ab12abcd"):
        assert (
            client.post(
                "account/password", json={"current": legacy, "password": password}
            ).status_code
            == 422
        )
    for password in ("Ab1!abcd", "Ab1!abcdefghijk"):
        assert client.post(
            "account/password", json={"current": legacy, "password": password}
        ).is_success
        bootstrap(client)
        legacy = password
    client.post("auth/logout", json={})
    bootstrap(client)
    assert (
        client.post(
            "auth/register",
            json={
                "email": credentials()["email"],
                "password": "Ab1!abcd",
                "display_name": "Test",
                "phone": "+12025550190",
                "confirm": "Ab1!abcd",
            },
        ).status_code
        == 201
    )


@pytest.fixture
def deletion_client(database):
    with TestClient(
        app, base_url="http://testserver/api/v1/", client=("deletion-test", 50100)
    ) as http:
        assert app.state.engine.url.database == database.url.database
        yield http


def test_indian_login_and_erasure(deletion_client, database):
    client = deletion_client
    from datetime import UTC, datetime

    import phonenumbers as pn

    from app.models import catalog as m

    sample = pn.example_number_for_type("IN", pn.PhoneNumberType.MOBILE)
    assert sample
    phone = str(sample.national_number)
    info = credentials()
    data = dict(**info, phone=phone, country="IN", display_name="Driver", confirm=info["password"])
    erasure = {"current": info["password"], "confirmation": "DELETE"}
    bootstrap(client)
    assert client.post("account/delete", json=erasure).status_code == 401
    assert client.post("auth/register", json=dict(data, country="")).status_code == 422
    assert client.post("auth/register", json=data).status_code == 201
    bootstrap(client)
    assert client.post("auth/logout", json={}).is_success
    bootstrap(client)
    login = dict(info, email=phone, country="IN")
    bad = client.post("auth/login", json=dict(login, password="Wrong123!"))
    assert bad.status_code == 401
    assert client.post("auth/login", json=login).is_success
    old = client.cookies[client.app.state.cookie]
    client.cookies.clear()
    bootstrap(client)
    assert client.post("auth/login", json=dict(info, email="+91" + phone)).is_success
    bootstrap(client)
    assert client.post("account/delete", json=dict(erasure, confirmation="NO")).status_code == 422
    assert (
        client.post("account/delete", json=dict(erasure, user_id=str(uuid4()))).status_code == 422
    )
    assert (
        client.post(
            "account/delete", json=erasure, headers={"Origin": "https://example.invalid"}
        ).status_code
        == 403
    )
    assert client.post("account/delete", json=dict(erasure, current="Wrong123!")).status_code == 401
    with database.begin() as db:
        row = db.execute(sa.select(users).where(users.c.email_normalized == info["email"])).one()
        uid = row.id
        assert row.phone == "+91" + phone
        vid = db.scalar(sa.select(vehicles.c.id).limit(1))
        config = m.metadata.tables["configurations"]
        cid = db.scalar(
            config.insert()
            .values(user_id=uid, vehicle_id=vid, label="Private", total_cents=1, revision=1)
            .returning(config.c.id)
        )
        db.execute(m.garage.insert().values(user_id=uid, vehicle_id=vid, configuration_id=cid))
        db.execute(m.builds.insert().values(user_id=uid, name="Private", slug="gt", code="test"))
        start = datetime.now(UTC).replace(minute=0, second=0, microsecond=0) + timedelta(days=180)
        slot = db.scalar(
            m.slots.insert()
            .values(
                vehicle_id=vid,
                dealership_id=db.scalar(sa.select(m.dealers.c.id).limit(1)),
                starts_at=start,
                ends_at=start + timedelta(hours=1),
                enabled=True,
            )
            .returning(m.slots.c.id)
        )
        bid = db.scalar(
            m.bookings.insert()
            .values(
                user_id=uid,
                slot_id=slot,
                starts_at=start,
                request_key=uuid4(),
                request_digest="test",
            )
            .returning(m.bookings.c.id)
        )
        db.execute(
            m.audit.insert().values(
                resource_id=bid,
                resource_type="booking",
                action="test",
                trace_id="trace",
                redacted_changes={},
            )
        )

    def fail(conn, cursor, statement, *args):
        if statement.startswith("DELETE FROM users"):
            raise RuntimeError("rollback test")

    event.listen(app.state.engine, "before_cursor_execute", fail)
    try:
        assert client.post("account/delete", json=erasure).status_code == 500
    finally:
        event.remove(app.state.engine, "before_cursor_execute", fail)
    with database.begin() as db:
        assert db.scalar(sa.select(m.bookings.c.id).where(m.bookings.c.id == bid))
    assert client.post("account/delete", json=erasure).is_success
    assert client.app.state.cookie not in client.cookies
    with database.begin() as db:
        for table in [m.bookings, m.garage, config, m.builds, sessions]:
            assert not db.scalar(sa.select(table.c.id).where(table.c.user_id == uid))
        assert not db.scalar(sa.select(m.audit.c.id).where(m.audit.c.resource_id == bid))
        assert not db.scalar(sa.select(users.c.id).where(users.c.id == uid))
        db.execute(m.slots.delete().where(m.slots.c.id == slot))
    client.cookies.set(client.app.state.cookie, old)
    assert client.get("account").status_code == 401
    client.cookies.clear()
    bootstrap(client)
    assert client.post("auth/register", json=data).status_code == 201


def test_last_admin(deletion_client, database):
    client = deletion_client
    info = register(client)
    with database.begin() as db:
        db.execute(
            users.update().where(users.c.email_normalized == info["email"]).values(role="admin")
        )
    payload = {"current": info["password"], "confirmation": "DELETE"}
    assert client.post("account/delete", json=payload).status_code == 409
    assert client.get("account").is_success
    with database.begin() as db:
        db.execute(
            users.update().where(users.c.email_normalized == info["email"]).values(role="member")
        )


def test_workshop_builds(deletion_client, database, monkeypatch):
    import base64
    from contextlib import closing

    from app.api.v1 import workshop

    c = deletion_client
    info = register(c)
    with database.connect() as db:
        vid = str(
            db.scalar(sa.select(vehicles.c.id).where(vehicles.c.slug == "porsche-911-gt3-rs"))
        )
    cfg = {
        "version": 1,
        "asset_version": "photo-v1",
        "components": {},
        "materials": {},
        "decals": [],
        "zoom": 1.25,
    }
    draft = {"name": "Road", "vehicle_id": vid, "config": cfg}
    path = "workshop"
    for patch in (
        {"components": {"wheel": "wrong"}},
        {"materials": {"paint": "red"}},
        {"zoom": 9},
        {"version": 2},
    ):
        assert c.post(path, json=dict(draft, config={**cfg, **patch})).status_code == 422
    layer = {
        "kind": "upload",
        "x": 50,
        "y": 50,
        "scale": 100,
        "rotation": 0,
        "colour": "#ffffff",
        "pixels": base64.b64encode(bytes(96 * 96 * 4)).decode(),
    }
    cfg["decals"] = [layer]
    assert c.post(path, json=draft).status_code == 422
    layer["permission"] = True
    first = c.post(path, json=draft).json()
    url = path + "/" + first["id"]
    layer["pixels"] = "bad"
    assert c.post(path, json=draft).status_code == 422
    cfg["decals"] = []
    second = c.post(path, json=dict(draft, name="Copy")).json()
    assert second["id"] != first["id"]
    assert c.post(url, json=dict(draft, revision=1, name="Updated")).is_success
    assert c.post(url, json=dict(draft, revision=1)).status_code == 409
    with closing(
        TestClient(app, base_url="http://testserver/api/v1/", client=("workshop-device", 6000))
    ) as other:
        assert other.get(path).status_code == 401
        bootstrap(other)
        assert other.post("auth/login", json=info).is_success
        bootstrap(other)
        assert other.get(url).json()["name"] == "Updated"
        assert len(other.get(path).json()) == 2
        assert other.post("auth/logout", json={}).is_success
        register(other)
        assert other.get(path).json() == []
        assert other.get(url).status_code == 404
        assert other.post(url, json=dict(draft, revision=2)).status_code == 404
        assert other.post(url + "/delete", json={}).status_code == 404
    assert c.post(url + "/delete", json={}).is_success
    assert c.get(url).status_code == 404
    monkeypatch.setattr(
        workshop,
        "assets",
        {
            "porsche-911-gt3-rs": {
                "approved": True,
                "version": "sample",
                "validated": True,
                "src": "/models/porsche-911-gt3-rs/sample/base.glb",
                "variant": "test",
                "source": "test",
                "credit": "test",
                "licence": "test",
                "materials": {},
                "components": {"wheel": {"choices": {"a": {}}}},
            }
        },
    )
    cfg.update(asset_version="sample", components={"wheel": "a"})
    assert c.post(path, json=draft).is_success
    cfg.update(components={"wheel": "b"})
    assert c.post(path, json=draft).status_code == 422


def test_studio_rollout(monkeypatch):
    from app.api.v1 import workshop

    assert len(workshop.ROLLOUT) == 6
    entries = {
        slug: dict.fromkeys(("credit", "licence", "source", "variant"), "test")
        | {
            "approved": True,
            "validated": True,
            "version": "v1",
            "materials": {},
            "components": {},
            "src": f"/models/{slug}/v1/base.glb",
        }
        for slug in workshop.ROLLOUT | {"yamaha-r1m-2020"}
    }
    monkeypatch.setattr(workshop, "assets", entries)
    assert set(workshop.registry()) == workshop.ROLLOUT
    entries["yamaha-r1m-2025"]["validated"] = False
    assert set(workshop.registry()) == {"porsche-911-gt3-rs"}
    entries["porsche-911-gt3-rs"]["licence"] = ""
    assert not workshop.registry()
