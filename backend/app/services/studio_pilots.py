"""Additional private pilots. Never included in the public approval registry."""

import hashlib
import os
from functools import lru_cache

from fastapi import Request

from app.services import yamaha_pilot as yamaha

CARRERA = "porsche-911-carrera-4s"
BMW = "bmw-s1000rr-local-pilot"
SPORT = "motorverse-sport-motorcycle"
CHIRON = "bugatti-chiron"
REVUELTO = "lamborghini-revuelto"
STANDALONE = {
    CARRERA: "Porsche 911 Carrera 4S",
    BMW: "BMW S1000RR older-generation prototype",
    SPORT: "MOTORVERSE Sport Motorcycle concept",
}
FILES = {
    CARRERA: (
        "97cf8ff269f93710cea8e0419add49b389ac94ecf81ebeb914c344d6d220ca03",
        17558964,
        "Karol Miklas / Lionsharp Studios",
        "free-porsche-911-carrera-4s-d01b254483794de3819786d93e0e1ebf",
    ),
    BMW: (
        "262a5a3f0165bbdb1416ca051b6a7d7223046f89c32957661765f3b06a13f878",
        11104156,
        "zuckerbaer",
        "bmw-s1000rr-obj-high-poly-16412b2f34454e1c964e7f5db71fae9b",
    ),
    SPORT: (
        "7b234b7ea9e64e7a4f512ee30c8f89f90789564d0d180dcc120adb6494b67898",
        5439912,
        "tevy.dev",
        "",
    ),
    CHIRON: (
        "9d1a26ebe982e765718d85315c03b39e0c5ad4903f7fbeefd0e0b3dc4cef9d40",
        6015456,
        "ALIEEEN",
        "free-bugatti-chiron-374890e62c5a44e9a739ca638b6e0a18",
    ),
    REVUELTO: (
        "d03c50972e4470a8cb459e495ff96ef80259b950d05fea6a2fdbd41484ff6cda",
        5685068,
        "ALIEEEN",
        "free-lamborghini-revuelto-cf52245eb68f48daa909c7ad2a8deaa3",
    ),
}
GROUPS = {
    "Primary paint": "PAINT_BODY",
    "Front rim": "RIM_FRONT",
    "Rear rim": "RIM_REAR",
    "Front caliper": "CALIPER_FRONT",
    "Rear caliper": "CALIPER_REAR",
    "Mirror housing": "MIRROR_PAINT",
    "Secondary paint": "PAINT_SECONDARY",
    "Spoiler": "SPOILER_PAINT",
    "Interior accent": "INTERIOR_ACCENT",
    "Seat": "SEAT",
    "Trim": "TRIM",
    "Carbon trim": "CARBON",
    "Exhaust": "EXHAUST",
    "Windscreen": "WINDSCREEN",
    "Headlight lenses": "HEADLIGHT_GLASS",
    "Windows": "WINDOW_TINT",
}


@lru_cache(maxsize=4)
def verified(slug: str, modified: int) -> bool:
    with path(slug).open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest() == FILES[slug][0]


def path(slug: str):
    return yamaha.PATH.parents[1] / slug / (slug + ".glb")


def available(request: Request, slug: str) -> bool:
    if (
        slug not in FILES
        or os.getenv("MOTORVERSE_STUDIO_PILOTS") != "1"
        or not yamaha.local_request(request)
    ):
        return False
    try:
        stat = path(slug).stat()
        return stat.st_size == FILES[slug][1] and verified(slug, stat.st_mtime_ns)
    except OSError:
        return False


def workshop(slug: str, model: dict) -> dict:
    bike = slug in {BMW, SPORT, yamaha.SLUG}
    wheels = ["three", "five", "racing"] if bike else ["five", "ten", "mesh", "racing"]
    modules = {"Front wheel": wheels, "Rear wheel": wheels}
    surfaces = ["Right", "Left", "Windscreen"]
    if bike:
        surfaces.extend(["Tank", "Tail"])
        modules["Mirrors"] = ["sport", "compact"]
        modules["Screen"] = ["touring", "race"]
        if slug != BMW:
            modules["Winglets"] = ["sport", "race"]
    else:
        surfaces.extend(["Bonnet", "Roof"])
        modules.update(
            {
                "Rear aero": ["ducktail", "sport", "gt"],
                "Splitter": ["sport"],
                "Side skirts": ["sport"],
                "Diffuser": ["sport"],
            }
        )
    return {**model, "pilot": slug, "surfaces": surfaces, "modules": modules}


def asset(slug: str) -> dict:
    digest, _, author, source = FILES[slug]
    enabled = {
        CARRERA: {"WINDOW_TINT", "HEADLIGHT_GLASS"},
        REVUELTO: {"INTERIOR_ACCENT", "CARBON", "EXHAUST", "WINDOW_TINT", "MIRROR_PAINT"},
        CHIRON: {
            "INTERIOR_ACCENT",
            "CARBON",
            "EXHAUST",
            "WINDOW_TINT",
            "PAINT_SECONDARY",
            "SPOILER_PAINT",
        },
        BMW: {"MIRROR_PAINT", "SEAT", "TRIM", "WINDSCREEN"},
        SPORT: {"MIRROR_PAINT", "WINDSCREEN"},
    }[slug] | {"PAINT_BODY", "RIM_FRONT", "RIM_REAR"}
    if slug != SPORT:
        enabled.update({"CALIPER_FRONT", "CALIPER_REAR"})
    materials = {}
    for label, material in GROUPS.items():
        if material not in enabled:
            continue
        choices = yamaha.PAINT
        if material.startswith(("RIM_", "CALIPER_")):
            choices = yamaha.RIMS | yamaha.PAINT
        if material == "HEADLIGHT_GLASS":
            choices = {
                "clear": yamaha.finish("Clear", "#e4f0ff", 0.08, 0.09, 0.2),
                "amber": yamaha.finish("Amber", "#ffb633", 0.12, 0.15, 0.56),
                "smoke": yamaha.finish("Smoke", "#293040", 0.14, 0.18, 0.7),
            }
        if material in ("WINDOW_TINT", "WINDSCREEN"):
            choices = yamaha.ASSET["materials"]["Windscreen"]["choices"]
        materials[label] = {"material": "MV_" + material, "choices": choices}
    return {
        "localPilot": True,
        "version": "local-" + digest[:12],
        "src": f"/api/v1/workshop/local/{slug}.glb",
        "credit": author,
        "source": "https://sketchfab.com/3d-models/" + source
        if source
        else "https://tevy.dev/models/sport-motorcycle",
        "licence": {SPORT: "CC0 1.0", CARRERA: "CC BY-SA 4.0"}.get(slug, "CC BY 4.0"),
        "components": {},
        "materials": materials,
        "artwork": {"mesh": "MV_PAINT_BODY", "uv": 0, "project": True},
        "forwardX": slug == CHIRON,
        "note": {
            CARRERA: "Local Carrera 4S pilot. Exact model year unverified.",
            BMW: "Older-generation prototype. Exact year unverified. Illustrative materials.",
            SPORT: "MOTORVERSE concept. Original unbranded sport motorcycle.",
        }.get(slug, "Local pilot. Exact trim and factory colours unverified."),
    }
