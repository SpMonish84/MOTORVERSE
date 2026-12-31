"""Owned Studio drafts. Geometry and material resources stay in the approved registry."""

import base64
import json
import re
from pathlib import Path
from typing import Literal
from uuid import UUID

import sqlalchemy as sa
from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.api.v1.accounts import DB, User
from app.models.catalog import users, vehicles
from app.models.catalog import workshop as w
from app.services import studio_pilots as pilots
from app.services import yamaha_pilot as pilot

router = APIRouter(prefix="/api/v1/workshop")
assets = json.loads((Path(__file__).parents[2] / "workshop.json").read_text(encoding="utf8"))


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, allow_inf_nan=False)


class Layer(Strict):
    kind: Literal["number", "text", "stripe", "diamond", "upload"]
    surface: str | None = Field(default=None, max_length=16)
    opacity: int = Field(default=100, ge=0, le=100)
    x: int = Field(ge=0, le=100)
    y: int = Field(ge=0, le=100)
    scale: int = Field(ge=10, le=200)
    rotation: int = Field(ge=-180, le=180)
    colour: str = Field(pattern="^#[a-fA-F0-9]{6}$")
    text: str = Field(default="", max_length=32, pattern=r"^[^\p{Cc}]*$")
    pixels: str = Field(default="", max_length=49152)
    permission: bool = Field(default=False, strict=True)

    @model_validator(mode="after")
    def validate_layer(self):
        if self.kind == "upload":
            if (
                not self.permission
                or len(base64.b64decode(self.pixels, validate=True)) != 96 * 96 * 4
            ):
                raise ValueError("Expected a permitted 96px RGBA tile")
        elif self.pixels or self.permission:
            raise ValueError("Unexpected graphic")
        if self.kind == "number" and not (
            self.text.isascii() and self.text.isdigit() and len(self.text) <= 3
        ):
            raise ValueError("Invalid racing number")
        if self.kind == "text" and not self.text:
            raise ValueError("Missing text")
        return self


class Config(Strict):
    version: Literal[1]
    asset_version: str = Field(min_length=1, max_length=64)
    components: dict[str, str] = Field(max_length=16)
    materials: dict[str, str] = Field(max_length=16)
    decals: list[Layer] = Field(max_length=12)
    zoom: float = Field(default=1, ge=1, le=2, multiple_of=0.25)
    photo: str = Field(default="", pattern=r"^[a-zA-Z0-9_.-]{0,80}$")
    environment: Literal["garage", "studio"] = "garage"

    @model_validator(mode="after")
    def uploads(self):
        if sum(d.kind == "upload" for d in self.decals) > 1:
            raise ValueError("One uploaded tile per build")
        return self


class Draft(Strict):
    vehicle_id: UUID | None
    studio_slug: str | None = None
    name: str = Field(min_length=1, max_length=60, pattern=r"^[^\p{Cc}]+$")
    config: Config
    revision: int = Field(default=0, ge=0)


# Exact catalogue variants, never name prefixes or manufacturer-wide grants.
PILOTS = {"porsche-911-gt3-rs", "yamaha-r1m-2025"}
ROLLOUT = PILOTS | {
    "ferrari-296-gtb",
    "lamborghini-revuelto",
    "kawasaki-ninja-h2r",
    "bmw-s-1000-rr",
}


def cleared(slug: str, entry: dict) -> bool:
    version = entry.get("version", "")
    return bool(
        slug in ROLLOUT
        and entry.get("approved") is True
        and entry.get("validated") is True
        and isinstance(version, str)
        and re.fullmatch(r"[a-zA-Z0-9_-]{1,64}", version)
        and version != "photo-v1"
        and entry.get("src") == f"/models/{slug}/{version}/base.glb"
        and all(
            isinstance(entry.get(k), str) and entry[k].strip()
            for k in ("credit", "licence", "source", "variant")
        )
        and all(isinstance(entry.get(k), dict) for k in ("components", "materials"))
    )


def registry() -> dict:
    ready = {key: v for key, v in assets.items() if cleared(key, v)}
    if not PILOTS.issubset(ready):
        return {key: v for key, v in ready.items() if key in PILOTS}
    return ready


@router.get("/assets")
def visible_assets(request: Request) -> dict:
    result = registry()
    if pilot.SLUG not in result and pilot.local_model(request):
        result[pilot.SLUG] = pilots.workshop(pilot.SLUG, pilot.ASSET)
    for slug in pilots.FILES:
        if slug not in result and pilots.available(request, slug):
            result[slug] = pilots.workshop(slug, pilots.asset(slug))
    return result


@router.get("/local/yamaha.glb")
def local_yamaha(request: Request):
    data = pilot.local_model(request)
    if not data:
        raise HTTPException(404, "Asset unavailable")
    return Response(
        data,
        media_type="model/gltf-binary",
        headers={"Cross-Origin-Resource-Policy": "same-origin"},
    )


@router.get("/local/{slug}.glb")
def local_glb(slug: str, request: Request):
    if not pilots.available(request, slug):
        raise HTTPException(404, "Asset unavailable")
    from fastapi.responses import FileResponse

    return FileResponse(
        pilots.path(slug),
        media_type="model/gltf-binary",
        headers={"Cross-Origin-Resource-Policy": "same-origin"},
    )


@router.get("")
def index(db: DB, user: User):
    query = (
        sa.select(
            w.c.id,
            w.c.name,
            w.c.vehicle_id,
            w.c.revision,
            w.c.created_at,
            w.c.updated_at,
            sa.func.coalesce(vehicles.c.slug, w.c.studio_slug).label("slug"),
            sa.func.coalesce(
                vehicles.c.name, sa.case(pilots.STANDALONE, value=w.c.studio_slug)
            ).label("model"),
        )
        .outerjoin(vehicles)
        .where(w.c.user_id == user.id)
    )
    return [dict(r) for r in db.execute(query.order_by(w.c.updated_at.desc())).mappings()]


@router.get("/{bid}")
def read(bid: UUID, db: DB, user: User):
    row = db.execute(sa.select(w).where(w.c.user_id == user.id, w.c.id == bid)).mappings().first()
    if not row:
        raise HTTPException(404, "Build unavailable")
    return dict(row)


def validate(db: DB, data: Draft, request: Request):
    if data.studio_slug is not None and (
        data.vehicle_id is not None or data.studio_slug not in pilots.STANDALONE
    ):
        raise HTTPException(422, "Invalid Studio identity")
    slug = data.studio_slug or db.scalar(
        sa.select(vehicles.c.slug).where(
            vehicles.c.id == data.vehicle_id, vehicles.c.published, vehicles.c.archived_at.is_(None)
        )
    )
    if not slug:
        raise HTTPException(404, "Vehicle unavailable")
    spec = registry().get(slug, {})
    if (
        slug == pilot.SLUG
        and not spec
        and data.config.asset_version == pilot.VERSION
        and pilot.local_model(request)
    ):
        spec = pilot.ASSET
    if not spec and pilots.available(request, slug) and data.config.asset_version != "photo-v1":
        spec = pilots.asset(slug)
    if data.studio_slug and not spec:
        raise HTTPException(409, "Studio pilot unavailable")
    if data.config.asset_version != spec.get("version", "photo-v1"):
        raise HTTPException(409, "Asset version changed")
    if spec.get("localPilot"):
        spec = pilots.workshop(slug, spec)
    for layer in data.config.decals:
        if layer.surface is not None and layer.surface not in spec.get("surfaces", []):
            raise HTTPException(422, "Unsupported artwork surface")
    for group, choices in (
        ("components", data.config.components),
        ("materials", data.config.materials),
    ):
        for key, value in choices.items():
            if group == "components" and value in spec.get("modules", {}).get(key, []):
                continue
            if value not in spec.get(group, {}).get(key, {}).get("choices", {}):
                raise HTTPException(422, "Unsupported modification")


@router.post("")
def create(data: Draft, db: DB, user: User, request: Request):
    validate(db, data, request)
    db.execute(sa.select(users.c.id).where(users.c.id == user.id).with_for_update())
    if (
        db.scalar(sa.select(sa.func.count()).select_from(w).where(w.c.user_id == user.id)) or 0
    ) >= 50:
        raise HTTPException(409, "Build storage full")
    return dict(
        db.execute(
            w.insert()
            .values(
                user_id=user.id,
                vehicle_id=data.vehicle_id,
                studio_slug=data.studio_slug,
                config=data.config.model_dump(),
                name=data.name,
                revision=1,
            )
            .returning(w)
        )
        .mappings()
        .one()
    )


@router.post("/{bid}")
def update(bid: UUID, data: Draft, db: DB, user: User, request: Request):
    existing = read(bid, db, user)
    if existing["vehicle_id"] != data.vehicle_id or existing["studio_slug"] != data.studio_slug:
        raise HTTPException(409, "Vehicle changed")
    validate(db, data, request)
    row = (
        db.execute(
            w.update()
            .where(w.c.user_id == user.id, w.c.id == bid, w.c.revision == data.revision)
            .values(name=data.name, config=data.config.model_dump(), revision=w.c.revision + 1)
            .returning(w)
        )
        .mappings()
        .first()
    )
    if not row:
        raise HTTPException(409, "Build changed on another device. Reopen it.")
    return dict(row)


@router.post("/{bid}/delete")
def delete(bid: UUID, db: DB, user: User):
    if not db.scalar(w.delete().where(w.c.user_id == user.id, w.c.id == bid).returning(w.c.id)):
        raise HTTPException(404, "Build unavailable")
    return {"deleted": True}
