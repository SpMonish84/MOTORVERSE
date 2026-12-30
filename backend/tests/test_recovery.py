from datetime import timedelta
from uuid import uuid4

import sqlalchemy as sa

from app.main import settings
from app.models.catalog import users
from app.services import mail


def test_recovery(client, database, monkeypatch):
    events = []

    def capture(config, recipient, name, kind, code=""):
        assert recipient == email
        assert name == "Rae Jones"
        events.append((kind, code))

    monkeypatch.setattr(mail, "deliver", capture)

    def boot():
        data = client.get("auth/csrf").json()
        client.headers.update({"Origin": settings.frontend_origin, "X-CSRF-Token": data["token"]})
        return data["account"]

    email = f"{uuid4()}@example.test"

    def call(path, **fields):
        return client.post("auth/recovery/" + path, json={"email": email, **fields})

    def age(seconds):
        with database.begin() as db:
            db.execute(
                users.update()
                .where(users.c.email_normalized == email)
                .values(otp_sent_at=sa.func.now() - timedelta(seconds=seconds))
            )

    boot()
    info = {
        "email": email.upper(),
        "phone": "+1 (202) 555-0182",
        "display_name": "Rae Jones",
        "password": "A7!password",
        "confirm": "A7!password",
    }
    assert client.post("auth/register", json=info).status_code == 201
    key = client.app.state.cookie
    old = client.cookies[key]
    client.cookies.clear()
    boot()
    assert (
        client.post(
            "auth/register", json=dict(info, email="second@example.test", phone="+12025550182")
        ).status_code
        == 400
    )
    assert (
        client.post("auth/register", json=dict(info, email=email, phone="+12025550183")).status_code
        == 400
    )
    assert client.post("auth/register", json=dict(info, phone="+910")).status_code == 422
    assert events == [("welcome", "")]
    assert client.post(
        "auth/login", json={"email": "+12025550182", "password": info["password"]}
    ).is_success
    other = client.cookies[key]
    client.cookies.clear()
    boot()
    unknown = client.post("auth/recovery/request", json={"email": "not-here@example.test"})
    assert unknown.json() == call("request").json() == {"ok": True}
    code = events[-1][1]
    assert len(code) == 6 and code.isdecimal()
    call("request")
    assert len(events) == 2
    age(301)
    assert call("verify", code=code).status_code == 400
    call("request")
    code = events[-1][1]
    wrong = "000000" if code != "000000" else "000001"
    for _ in range(5):
        assert call("verify", code=wrong).status_code == 400
    assert call("verify", code=code).status_code == 400
    age(61)
    call("request")
    age(61)
    previous = events[-1][1]
    call("request")
    code = events[-1][1]
    if previous != code:
        assert call("verify", code=previous).status_code == 400
    change = {"password": "New1!pass", "confirm": "New1!pass"}
    assert call("reset", **change).status_code == 400
    assert call("verify", code=code).is_success
    assert call("verify", code=code).status_code == 400
    with database.begin() as db:
        db.execute(
            users.update()
            .where(users.c.email_normalized == email)
            .values(reset_until=sa.func.now() - timedelta(seconds=1))
        )
    assert call("reset", **change).status_code == 400
    age(61)
    call("request")
    assert call("verify", code=events[-1][1]).is_success
    grant = client.cookies[key + "_reset"]
    assert call("reset", **change).is_success
    assert events[-1][0] == "changed"
    assert boot() is None
    client.cookies.set(key + "_reset", grant)
    assert call("reset", **change).status_code == 400
    for session in [old, other]:
        client.cookies.clear()
        client.cookies.set(key, session)
        assert boot() is None
    client.cookies.clear()
    boot()
    assert client.post(
        "auth/login", json={"email": email, "password": change["password"]}
    ).is_success


def test_templates():
    msg = mail.message(settings, "driver@example.test", "Rae Jones", "welcome")
    assert msg["Subject"] == "Welcome to MOTORVERSE, Rae!"
    html = msg.get_body(("html",))
    plain = msg.get_body(("plain",))
    otp = mail.message(settings, "driver@example.test", "Driver", "otp", "123456").get_body(
        ("plain",)
    )
    assert html and "EXPLORE MOTORVERSE" in html.get_content()
    assert plain and "Hi Rae" in plain.get_content()
    assert otp and "five minutes" in otp.get_content()


def test_recovery_limits(client, database):
    from app.models.catalog import limits
    from app.services.accounts import digest

    token = client.get("auth/csrf").json()["token"]
    client.headers.update({"Origin": settings.frontend_origin, "X-CSRF-Token": token})
    path = "auth/recovery/request"
    data = {"email": f"{uuid4()}@example.test"}
    for _ in range(10):
        assert client.post(path, json=data).is_success
    assert client.post(path, json=data).status_code == 429
    with database.begin() as db:
        db.execute(
            limits.update()
            .where(limits.c.bucket == digest("issue:ip:testclient"))
            .values(attempts=40)
        )
    assert client.post(path, json={"email": "another@example.test"}).status_code == 429
