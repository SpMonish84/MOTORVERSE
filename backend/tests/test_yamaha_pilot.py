from types import SimpleNamespace
from typing import cast

import pytest
from fastapi import HTTPException, Request
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.api.v1 import workshop
from app.services import studio_pilots as pilots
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
    monkeypatch.delenv("MOTORVERSE_STUDIO_PILOTS", raising=False)
    monkeypatch.setattr(
        pilots,
        "path",
        lambda slug: SimpleNamespace(
            stat=lambda: SimpleNamespace(st_size=pilots.FILES[slug][1], st_mtime_ns=1)
        ),
    )
    monkeypatch.setattr(pilots, "verified", lambda *_: True)
    assert not workshop.visible_assets(request)
    monkeypatch.setenv("MOTORVERSE_STUDIO_PILOTS", "1")
    local = workshop.visible_assets(request)
    assert set(local) == {pilots.BMW, pilots.SPORT, pilots.CHIRON, pilots.REVUELTO, pilots.CARRERA}
    carrera = local[pilots.CARRERA]
    assert carrera["licence"] == "CC BY-SA 4.0"
    assert "Headlight lenses" in carrera["materials"]
    assert not carrera["components"]
    assert "mesh" in carrera["modules"]["Rear wheel"]
    assert "mesh" not in local[pilots.SPORT]["modules"]["Rear wheel"]
    assert "Winglets" not in local[pilots.BMW]["modules"]
    config = workshop.Config(
        version=1,
        asset_version=carrera["version"],
        components={"Rear wheel": "mesh"},
        materials={},
        decals=[],
    )
    draft = workshop.Draft(vehicle_id=None, studio_slug=pilots.CARRERA, name="Track", config=config)
    workshop.validate(cast(Session, None), draft, request)
    config.components["Rear wheel"] = "three"
    with pytest.raises(HTTPException, match="Unsupported modification"):
        workshop.validate(cast(Session, None), draft, request)
    config.components.clear()
    old = {
        "kind": "number",
        "text": "46",
        "x": 50,
        "y": 50,
        "rotation": 0,
        "scale": 100,
        "colour": "#fafafa",
    }
    layer = workshop.Layer.model_validate(old)
    assert layer.opacity == 100 and layer.surface is None
    config.decals = [layer]
    workshop.validate(cast(Session, None), draft, request)
    layer.surface = "Tank"
    with pytest.raises(HTTPException, match="Unsupported artwork surface"):
        workshop.validate(cast(Session, None), draft, request)
    with pytest.raises(ValidationError):
        workshop.Layer.model_validate({**old, "opacity": 101})
    assert not pilots.available(request, "porsche-911-gt3-rs")
    assert "Spoiler" in local[pilots.CHIRON]["materials"]
    assert "Front caliper" not in local[pilots.SPORT]["materials"]
    monkeypatch.setattr(pilots, "verified", lambda *_: False)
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
    monkeypatch.setattr(pilots, "verified", lambda *_: True)
    settings.environment = "production"
    assert not workshop.visible_assets(request)
    assert not pilot.local_model(request)
    settings.environment = "development"
    request.scope["client"] = ("192.0.2.1", 9000)
    assert not pilot.local_model(request)
