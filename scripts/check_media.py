"""Fail closed on a release checkout. --inventory also verifies local private files."""

import argparse
import csv
import hashlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = "frontend/public"
PRIVATE = ("vehicle-images", ".cache/studio-assets", PUBLIC + "/vehicle-preview")
NOTICES = {
    "fonts/inter-OFL.txt",
    "fonts/jetbrains-mono-OFL.txt",
    "fonts/space-grotesk-OFL.txt",
    "images/heritage/CREDITS.md",
}


def check(root: Path, inventory: bool = False) -> None:
    def require(ok: bool, reason: str) -> None:
        if not ok:
            raise SystemExit(reason)

    if not inventory:
        for name in PRIVATE:
            require(not (root / name).exists(), f"Private directory present: {name}")
    seen = set()
    approved = set()
    held = set()
    with (root / "docs/PRODUCTION_MEDIA.csv").open(encoding="utf-8-sig") as source:
        for row in csv.DictReader(source):
            name = row["Path"]
            path = root / name
            require(
                path.resolve().is_relative_to(root) and name not in seen, "Invalid path"
            )
            seen.add(name)
            sha = row["SHA256"]
            if row["Release"] == "hold":
                held.add(sha)
                if not inventory:
                    require(not path.exists(), "Held asset in release")
                    continue
            else:
                require(
                    row["Release"] == "allow with credits"
                    and row["Type"] == "tracked image"
                    and name.startswith(PUBLIC + "/images/")
                    and path.suffix in {".jpg", ".webp"}
                    and bool(row["Evidence"]),
                    "Unexpected release approval",
                )
                approved.add(sha)
            require(path.is_file() and not path.is_symlink(), f"Missing file: {name}")
            require(
                hashlib.sha256(path.read_bytes()).hexdigest() == sha,
                f"Hash mismatch: {name}",
            )
    require(
        len(approved) == 44 and not approved & held, "Review approved images and rights"
    )
    for name in NOTICES:
        require((root / PUBLIC / name).is_file(), "Missing attribution")
    for path in (root / PUBLIC).rglob("*"):
        require(not path.is_symlink(), "Symlink in public tree")
        if not path.is_file() or path.name == ".gitkeep":
            continue
        rel = path.relative_to(root / PUBLIC).as_posix()
        if inventory and rel in {
            "vehicle-preview/home.json",
            "vehicle-preview/manifest.json",
        }:
            continue
        require(
            rel in NOTICES or PUBLIC + "/" + rel in seen, f"Unlisted public file: {rel}"
        )
    if inventory:
        for name in PRIVATE[:2]:
            for path in (root / name).rglob("*"):
                if path.suffix.lower() in {
                    ".jpg",
                    ".jpeg",
                    ".webp",
                    ".png",
                    ".avif",
                    ".gif",
                    ".mp4",
                    ".webm",
                    ".glb",
                    ".gltf",
                }:
                    require(
                        path.relative_to(root).as_posix() in seen,
                        "Unlisted private media",
                    )
    print(
        f"{len(seen)} manifest rows, {len(approved)} approved images, inventory={inventory}"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--inventory", action="store_true")
    check(ROOT, parser.parse_args().inventory)
