"""Private, opt-in local asset. Never merge this into the public registry."""

import hashlib
import os
from functools import lru_cache
from pathlib import Path

from fastapi import Request

SLUG = "yamaha-r1m-2025"
VERSION = "local-r1m-65ea144b"
PATH = Path(__file__).resolve().parents[3] / ".cache/studio-assets/Yamaha/yamaha-r1m-pilot.glb"
DIGEST = "65ea144be3deb9d5b2684409b02e12008238bd7b6d89ca515507b3d190c2a389"


@lru_cache(maxsize=1)
def _checked(path: Path, modified: int) -> bytes | None:
    data = path.read_bytes()
    return data if hashlib.sha256(data).hexdigest() == DIGEST else None


def local_request(request: Request) -> bool:
    return not (
        request.app.state.settings.environment != "development"
        or os.getenv("MOTORVERSE_PUBLIC_BUILD") == "1"
        or not request.client
        or request.client.host not in {"127.0.0.1", "::1"}
        or request.url.hostname not in {"127.0.0.1", "::1", "localhost"}
    )


def local_model(request: Request) -> bytes | None:
    if os.getenv("MOTORVERSE_YAMAHA_PILOT") != "1" or not local_request(request):
        return None
    try:
        info = PATH.stat()
        return _checked(PATH, info.st_mtime_ns) if info.st_size == 15294916 else None
    except OSError:
        return None


def finish(label: str, colour: str, metalness: float, roughness: float, opacity: float = 1):
    return {
        "label": label,
        "colour": colour,
        "metalness": metalness,
        "roughness": roughness,
        "opacity": opacity,
    }


PAINT = {
    "scarlet": finish("Scarlet gloss", "#c51b28", 0.28, 0.19),
    "blue": finish("Cobalt metallic", "#124ab6", 0.63, 0.25),
    "graphite": finish("Graphite matte", "#37393c", 0.15, 0.78),
    "pearl": finish("Pearl white", "#ecebe4", 0.34, 0.24),
}
RIMS = {
    "gold": finish("Satin gold", "#d49a38", 0.72, 0.34),
    "black": finish("Black", "#171820", 0.46, 0.35),
    "silver": finish("Silver", "#c5ccd6", 0.81, 0.26),
}


def group(material: str, meshes: list[str], choices: dict):
    return {"mesh": meshes[0], "additional": meshes[1:], "material": material, "choices": choices}


FAIRING = "MV_MAIN_FAIRING_046"
ASSET = {
    "localPilot": True,
    "version": VERSION,
    "src": "/api/v1/workshop/local/yamaha.glb",
    "credit": "shindedhirendra780",
    "source": "https://sketchfab.com/3d-models/yamaha-r1m-cc5e33e96a6241afa88ec00cd6867b80",
    "licence": "CC BY 4.0",
    "components": {},
    "artwork": {"mesh": FAIRING, "uv": 0, "atlas": [1, 0, 3]},
    "materials": {
        "Fairing": group("MV_PAINT_FAIRING", [FAIRING], PAINT),
        "Front fender": group("MV_PAINT_FENDER", ["MV_FRONT_FENDER_021"], PAINT),
        "Tail": group("MV_PAINT_TAIL", ["MV_TAIL_PAINT_061"], PAINT),
        "Tank": group("MV_PAINT_TANK", [f"MV_TANK_PAINT_{n}" for n in (120, 122, 123, 124)], PAINT),
        "Front rim": group(
            "MV_RIM_FRONT", [f"MV_FRONT_RIM_{n:03}" for n in (23, 31, 33, 35, 37, 39)], RIMS
        ),
        "Rear rim": group(
            "MV_RIM_REAR", [f"MV_REAR_RIM_{n:03}" for n in (63, 71, 73, 75, 77, 79)], RIMS
        ),
        "Mirror housing": group("MV_MIRROR_HOUSING", ["MV_MIRROR_HOUSING_098"], PAINT),
        "Windscreen": group(
            "MV_WINDSCREEN",
            ["MV_WINDSCREEN_047"],
            {
                "smoke": finish("Smoke", "#242f3d", 0, 0.1, 0.55),
                "clear": finish("Clear", "#cbd9e7", 0, 0.08, 0.2),
            },
        ),
    },
}
