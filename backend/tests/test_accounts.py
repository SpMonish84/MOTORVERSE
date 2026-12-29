from datetime import timedelta
from itertools import count
from uuid import uuid4

import sqlalchemy as sa

from app.main import settings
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
    register(client)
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
