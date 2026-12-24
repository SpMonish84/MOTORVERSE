from datetime import UTC, datetime, timedelta
from uuid import uuid4

import sqlalchemy as sa
from fastapi.testclient import TestClient
from test_accounts import bootstrap, register

from app.appointments import calendar, promote
from app.models import catalog as m


def selection(slot):
    return {
        "vehicle_id": slot["vehicle_id"],
        "location_id": slot["location_id"],
        "slot_id": slot["id"],
    }


def create(slot):
    return {**selection(slot), "request_key": str(uuid4())}


def test_workflow(client: TestClient, database):
    with database.begin() as db:
        calendar(db)
        calendar(db)

    def times(slug):
        return [
            x for x in client.get("availability/" + slug).json()["slots"] if x["city"] != "Pune"
        ]

    cars = times("porsche-911-gt3-rs")
    bikes = times("ducati-panigale-v4")
    assert len(cars) == len(bikes) == 240
    assert client.get("availability/kawasaki-ninja-h2r").status_code == 404
    item = create(cars[0])
    assert client.post("bookings", json=item).status_code in (401, 403)
    register(client)
    for path in ("users", "slots", "activity", "overview", "bookings", "vehicles", "locations"):
        assert client.get("admin/" + path).status_code == 403
    assert client.post("admin/slots/" + cars[0]["id"], json={"enabled": False}).status_code == 403

    def post(path, data, code=200):
        result = client.post(path, json=data)
        assert result.status_code == code, result.text
        return result.json()

    key = post("bookings", item)["id"]
    assert post("bookings", item)["id"] == key
    post("bookings", create(bikes[0]), 409)
    post("bookings", create(cars[0]), 409)
    post("bookings", dict(item, location_id=str(uuid4())), 409)
    path = "bookings/" + key
    assert "BEGIN:VEVENT" in client.get(path + "/calendar").text
    post(path + "/move", selection(cars[5]))
    assert client.get(path).json()["id"] == cars[5]["id"]
    second = post("bookings", create(bikes[10]))["id"]
    post(path + "/move", selection(cars[10]), 409)
    assert client.get(path).json()["id"] == cars[5]["id"]
    post("bookings/" + second + "/cancel", {})
    post("bookings/" + second + "/cancel", {}, 409)
    assert client.get("bookings?group=cancelled").json()["count"] == 1
    uid = client.get("account").json()["id"]
    post("auth/logout", {})
    operator = register(client)
    assert client.get(path).status_code == 404
    post(path + "/cancel", {}, 404)
    post("bookings", create(cars[5]), 409)
    with database.begin() as db:
        promote(db, operator["email"])
    assert client.get("admin/overview").status_code == 401
    bootstrap(client)
    post("auth/login", operator)
    admin = bootstrap(client)
    assert admin["role"] == "admin"

    def get(path):
        return client.get("admin/" + path).json()

    with database.begin() as db:
        count = db.scalar(sa.select(sa.func.count()).select_from(m.bookings))
    assert get("overview")["totals"]["reservations"] == count
    assert len(get("bookings?customer=" + uid)["items"]) == 2
    assert get("users")["items"]
    assert get("locations")["locations"]
    assert get("slots")["items"]
    route = "admin/" + path
    post(route, {"status": "completed"}, 409)
    post(route, {"status": "confirmed"})
    post(route, {"status": "confirmed"}, 409)
    post("admin/slots/" + cars[5]["id"], {"enabled": False}, 409)
    post("admin/locations/" + cars[5]["location_id"], {"enabled": False}, 409)
    post(route, {"status": "cancelled", "reason": "Demo closure"})
    post("admin/locations/" + cars[5]["location_id"], {"enabled": False})
    post("bookings", create(cars[5]), 409)
    post("admin/locations/" + cars[5]["location_id"], {"enabled": True})
    post("admin/slots/" + cars[5]["id"], {"enabled": False})
    post("bookings", create(cars[5]), 409)
    post("admin/users/" + admin["id"], {"enabled": False}, 404)
    post("admin/users/" + uid, {"enabled": False})
    post("admin/users/" + uid, {"enabled": True})
    assert get("activity")["items"][0]["resource_id"] == uid
    vehicle = get("vehicles?q=911")["items"][0]
    post(
        "admin/vehicles/" + vehicle["id"],
        {"published": True, "bookable": True, "featured": True, "short_description": "Demo"},
    )
    start = datetime.now(UTC).replace(minute=0, second=0, microsecond=0)
    data = selection(cars[0])
    del data["slot_id"]
    post("admin/slots", dict(data, starts_at=start.isoformat()), 409)
    post("admin/slots", dict(data, starts_at=(start + timedelta(days=40)).isoformat()))
    with database.begin() as db:
        past = db.scalar(
            m.slots.insert()
            .values(
                vehicle_id=data["vehicle_id"],
                dealership_id=data["location_id"],
                enabled=True,
                starts_at=start - timedelta(hours=2),
                ends_at=start - timedelta(hours=1),
            )
            .returning(m.slots.c.id)
        )
    post("bookings", dict(create(cars[0]), slot_id=str(past)), 409)

    # Two independent authenticated customers contend for one PostgreSQL slot.
    from concurrent.futures import ThreadPoolExecutor
    from threading import Barrier

    headers = []
    for _ in range(2):
        client.cookies.clear()
        register(client)
        headers.append(
            {
                "Cookie": client.build_request("GET", "account").headers["cookie"],
                "X-CSRF-Token": client.headers["X-CSRF-Token"],
            }
        )
    client.cookies.clear()
    start_line = Barrier(2, timeout=10)

    def compete(auth):
        start_line.wait()
        return client.post("bookings", json=create(cars[30]), headers=auth).status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(compete, headers)) == [200, 409]
