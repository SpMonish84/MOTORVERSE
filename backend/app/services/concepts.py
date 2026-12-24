"""Versioned fixtures for original concepts, independent of published inventory."""

from uuid import NAMESPACE_URL, UUID, uuid5

from fastapi import HTTPException

from app.schemas.catalog import Option

MODELS = {"r-sport": 1250000, "gt": 7200000}
PRICES = {
    "paint": {
        "Racing Red": 0,
        "Racing Blue": 6000,
        "Midnight Black": 2000,
        "Pearl White": 3500,
        "Graphite Silver": 4000,
        "Heritage Yellow": 4500,
    },
    "finish": {"Gloss": 0, "Matte": 8500, "Metallic": 10500, "Satin": 9000, "Carbon weave": 28000},
    "wheels": {"Five spoke": 0, "Turbine": 22500},
    "rim": {"Titanium": 0, "Bronze": 7000, "Black": 3000},
    "brakes": {"Red": 0, "Yellow": 1500, "Silver": 2500},
    "glass": {"Smoke": 0, "Clear": 1200},
    "seat": {"Charcoal": 0, "Cognac": 8000},
    "mirrors": {"Body": 0, "Black": 1800},
    "lights": {"On": 0, "Off": 0},
    "exhaust": {"Brushed": 0, "Short black": 19000},
    "guard": {"Body": 0, "Black": 2500},
    "roof": {"Body": 0, "Black": 10000},
    "wing": {"Clean": 0, "Track": 34000},
}


def identifier(key: str) -> UUID:
    return uuid5(NAMESPACE_URL, "motorverse/studio/1/" + key)


def concept(slug: str) -> dict:
    if slug not in MODELS:
        raise HTTPException(404, "Unknown concept")
    bike = slug == "r-sport"
    options = []
    for group, entries in PRICES.items():
        if group in (("wing", "roof") if bike else ("exhaust", "guard")):
            continue
        for i, (name, price) in enumerate(entries.items()):
            options.append(
                Option(
                    id=identifier(f"{slug}/{group}/{name}"),
                    group_key=group,
                    code=name,
                    delta_cents=price,
                    is_default=i == 0,
                    material=name,
                    target_node=group,
                )
            )
    required = ("exhaust", "Short black") if bike else ("wing", "Track")

    def key(group: str, code: str) -> UUID:
        return identifier(f"{slug}/{group}/{code}")

    return {
        "id": identifier(slug),
        "revision": 1,
        "configurable": True,
        "demo_price": True,
        "currency": "USD",
        "base_cents": MODELS[slug],
        "options": options,
        "conflicts": [(key(*required), key("wheels", "Five spoke"))],
        "rules": [required[1] + " requires Turbine wheels in this simulated package."],
    }


def lookup(vid: UUID) -> dict | None:
    return next((concept(slug) for slug in MODELS if identifier(slug) == vid), None)
