from types import SimpleNamespace

from fastapi import Request

from app.api.v1 import workshop
from app.services import yamaha_pilot as pilot


def test_yamaha_is_local_only(monkeypatch, tmp_path):
    settings = SimpleNamespace(environment="development")
    app = SimpleNamespace(state=SimpleNamespace(settings=settings))
    request = Request(
        {
            "type": "http",
            "app": app,
            "client": ("127.0.0.1", 9000),
            "headers": [(b"host", b"localhost")],
            "path": "/",
        }
    )
    monkeypatch.setattr(workshop, "assets", {})
    monkeypatch.setattr(pilot, "PATH", tmp_path / "pilot.glb")
    monkeypatch.delenv("MOTORVERSE_PUBLIC_BUILD", raising=False)
    monkeypatch.setenv("MOTORVERSE_YAMAHA_PILOT", "1")
    assert not workshop.visible_assets(request)
    pilot.PATH.write_bytes(b"invalid")
    assert not workshop.visible_assets(request)
    assert not pilot._checked(pilot.PATH, 0)
    monkeypatch.setattr(
        pilot,
        "PATH",
        SimpleNamespace(stat=lambda: SimpleNamespace(st_size=15294916, st_mtime_ns=1)),
    )
    monkeypatch.setattr(pilot, "_checked", lambda *_: b"checked")
    assert set(workshop.visible_assets(request)) == {pilot.SLUG}
    assert not workshop.registry()
    monkeypatch.delenv("MOTORVERSE_YAMAHA_PILOT")
    assert not pilot.local_model(request)
    monkeypatch.setenv("MOTORVERSE_YAMAHA_PILOT", "1")
    monkeypatch.setenv("MOTORVERSE_PUBLIC_BUILD", "1")
    assert not pilot.local_model(request)
    monkeypatch.delenv("MOTORVERSE_PUBLIC_BUILD")
    settings.environment = "production"
    assert not pilot.local_model(request)
    settings.environment = "development"
    request.scope["client"] = ("192.0.2.1", 9000)
    assert not pilot.local_model(request)
