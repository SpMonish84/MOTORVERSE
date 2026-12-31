# Studio asset requirements

The old GT and R-Sport designs use procedural body sections, shared materials, simplified parts and an SVG fallback. Neither has manufacturer geometry. They remain separate original concepts for saved builds. No approved model files were found in the local media or public model directories.

## Phase 12I pilot and exact files

All six files below are missing. Paths are relative to frontend/public and assume the first reviewed export is version v1. Use the 2025 Japan R1M as the single Yamaha entry. The 2015 Europe and 2020 Japan R1Ms stay in photography mode alongside the other 97 entries outside the rollout.

1. Validate the car and motorcycle first. Required files are `models/porsche-911-gt3-rs/v1/base.glb` and `models/yamaha-r1m-2025/v1/base.glb`.
2. After both pilots pass, prepare `models/ferrari-296-gtb/v1/base.glb`, `models/lamborghini-revuelto/v1/base.glb`, `models/kawasaki-ninja-h2r/v1/base.glb` and `models/bmw-s-1000-rr/v1/base.glb`.
3. Keep editable Blender source, licence evidence and review records private. For each approved swap export `parts/<slot>/<choice>.glb` beside the base file. Supply an authorized carbon weave map as `textures/carbon.webp` where supported. Use self-contained optimized GLBs with Meshopt compression, embedded compressed textures and no external decoder requests. The renderer supports local Meshopt decoding. No exports or GPU performance tests have been completed.
4. In Blender check unit scale, variant dimensions and reference silhouettes, normals, separated meshes, material assignments, named empty transforms and a non-overlapping decal UV channel. Align each replacement to the mount, inspect clearance and kit conflicts and test a UV checker across seams. Reimport the optimized export and compare it against the source before reviewing it on devices.
5. Use the exact catalogue slug and register `variant`, `version`, `src`, `source`, `credit`, `licence`, `components` and `materials`. Set `approved` and `validated` true only after rights and technical review in an isolated test environment. The API checks these declarations and the path. It cannot establish provenance or geometric accuracy. The other four entries stay hidden until both pilots pass.

### Acquisition review

[GT3 RS by musiss](https://sketchfab.com/3d-models/porsche-911-gt3-rs-73a595bff7d5498fa1891c4a78787d26) and [R1M by shindedhirendra780](https://sketchfab.com/3d-models/yamaha-r1m-cc5e33e96a6241afa88ec00cd6867b80) are leads only. Anonymous download requests returned 401. No original files, generation match, underlying rights or modular geometry were verified. No game extracts or paid assets are permitted.

## Required model registry

Every entry below is missing. Supply one validated GLB per slug. Match the catalogue variant and reference market. For records without a year, document the generation, model year and market and resolve them against the catalogue before approval.

| Catalogue slug | Required asset |
| --- | --- |
| porsche-911-gt3-rs | Porsche 911 GT3 RS, confirm generation and aero package |
| ferrari-296-gtb | Ferrari 296 GTB coupe |
| lamborghini-revuelto | Lamborghini Revuelto |
| yamaha-r1m-2025 | Yamaha YZF-R1M 2025 Japan |
| kawasaki-ninja-h2r | Kawasaki Ninja H2R closed-course version |
| bmw-s-1000-rr | BMW S 1000 RR 2025 |

## Acceptance before enabling 3D

- Prefer glTF 2.0 packaged as a self-contained GLB. Use metres, Y up, nose along positive X, wheels at ground level. Preserve audited dimensions, mirrors, fairings, badges and interiors. Use metallic-roughness PBR, UVs and normals. Separate paint and trim. Require documented factory paint references before enabling material changes.
- Target 5 to 15 MB per optimized base GLB where practical, 150k visible triangles, 80 draw calls and 2048 px textures (1024 px for minor parts). Use embedded optimized maps. No external buffers, decoder downloads or remote texture dependencies. Profile the actual file on mobile before release.
- Record the creator, source, dated licence, permission evidence, attribution, trademark and livery rights, allowed edits, commercial web use, downloadable redistribution rights, SHA-256 and reviewer in the asset ledger. Reject unclear rights. Obtain separate clearance for every photo and derivative.
- Only after review, register a local /models/<slug>/<version>/base.glb, credit and licence in backend/app/workshop.json. Test geometry, orbit, zoom, camera presets, contact shadows, environment reflections, mobile frame times, context loss and return to photography. Update registry tests to reflect approved assets. No model has passed this gate yet.

## Photography

The ignored private preview manifest has one reference per catalogue entry. Two fictional demo entries use illustrative references. The remaining references still require individual trim, year and rights confirmation. Only photographed views are selectable. Red, blue and other visible colour descriptions describe those images and imply no factory availability. The credited public map has photography for 17 slugs, including details and historical references. The Porsche artist rendering is excluded. Uncovered public entries show an unavailable state. Use a clean release tree without private previews as described in DEPLOYMENT_READINESS.md.

## Phase 12H modular handoff

The approved registry is backend/app/workshop.json, keyed by exact catalogue slug. GET /api/v1/workshop/assets returns only entries explicitly marked approved. The frontend photo map remains separate. No files are fetched from vehicle games. No GLB or component is registered as approved. Empty slots do not create controls.

For each approved record provide approved, version, src, credit, source, licence, materials and components. Record the asset digest, measured reference dimensions, creator, source, allowed derivatives and redistribution evidence in the rights ledger. Keep file paths local to the approved public asset tree. Increment version whenever node names, geometry, defaults or UVs change. Builds pin this version. Old versions require review before reopening against a new model.

| Resource | Required fields and geometry |
| --- | --- |
| Base | Self-contained GLB at /models/<slug>/<version>/base.glb. Use unique node and material names, rigid meshes, metre scale and validated dimensions. |
| components[slot] | mount is an exact named transform. factory lists original mesh names to hide. Each choices[id] supplies label and src of a local GLB authored relative to that mount. Group mutually exclusive kits under one slot. Only register independently compatible slots. |
| materials[slot] | mesh and material identify one named PBR surface. choices[id] contains label, colour, metalness and roughness in 0 to 1, optional opacity and optional local colour map. Author carbon weave as a texture. Check transparent glass sorting. |
| artwork | Optional mesh plus numeric uv channel for a dedicated 2:1 mapped print surface. Check seams, mirroring, bleed and part swaps. The sheet remains flat when that surface is absent. |

For each of the three car variants above supply individual compatible wheel sets, spoilers, front and rear bumpers, skirts, bonnets, kits, headlights, mirrors and exhausts. For each motorcycle variant supply fairings, screens, wheels, exhausts, winglets, mirrors, seats and panels. Include per-axle transforms for assembled wheel sets. Request approved material slots for body paint, metallic, matte, gloss, carbon, rims, calipers, mirrors and supported glazing only. No physical fitment claims are made.

Optimize geometry offline, deduplicate vertices and compress texture maps. Ship only embedded or local formats supported by the loader. Verify desktop and mobile GPU cost and cleanup with a licensed car and motorcycle before enabling any entry. Check front, rear, side, both quarter views, reset, bounded orbit, fullscreen, both environments, context loss and every allowed part combination. No geometry, material, texture or livery projection has passed a real-asset test yet.

## Private Yamaha R1M development pilot

Keep the supplied package under `.cache/studio-assets/Yamaha/`. The API checks the length and SHA-256 of `yamaha-r1m-pilot.glb`. In the development backend shell set `$env:MOTORVERSE_YAMAHA_PILOT="1"` before starting the API. Bind both servers to loopback and keep them off tunnels and public proxies. Open `/configurator/yamaha-r1m-2025` and select **View local 3D pilot**. Remove the flag and restart to disable. Production, public builds, missing files and hash mismatches fail closed. Pilot builds require the matching local asset version to reopen.

The catalogue slug identifies the Garage record only. Exact 2025 alignment and redistribution rights remain unverified. The embedded attribution names shindedhirendra780 and CC BY 4.0. See the private SOURCE_AND_LICENSE.md before further use. The prepared pose, mesh simplification, UV changes and runtime finishes are adaptations. No replacement geometry is supplied. The stripe editor uses the main fairing's atlas tile and can split artwork across UV islands. The public registry and two-pilot approval requirement are unchanged.

For the isolated test, use development settings with outbound mail disabled, Chrome, the local frontend in TEST_URL and the same process flag. Run `python tests/booking_browser.py` from backend with the project virtual environment. The flag selects the pilot scenario against disposable PostgreSQL.

## Phase 12J private Studio pilots

Run `alembic upgrade head` from the backend virtual environment. Migration mv0007 leaves existing catalogue references intact and allows exactly one catalogue ID or standalone Studio slug per custom build. A downgrade will refuse to drop the slug while standalone builds exist. Back up those builds before a downgrade.

Set `$env:MOTORVERSE_STUDIO_PILOTS="1"` in the local development API shell and restart. Keep both servers on loopback. Yamaha still uses its independent flag. The API verifies size and SHA-256 against the allowlist in `backend/app/services/studio_pilots.py`. Do not expose these servers through a tunnel. No file belongs under public or in Git.

Each path below is relative to `.cache/studio-assets/`. Open `/configurator/<folder>` for direct access. Choose **View local 3D pilot** on either car. The two standalone motorcycles appear in Studio only. Catalogue BMW photography is independent.

| Private GLB | Source and supplied licence | Adaptation and controls |
| --- | --- | --- |
| lamborghini-revuelto/lamborghini-revuelto.glb | [ALIEEEN](https://sketchfab.com/3d-models/free-lamborghini-revuelto-cf52245eb68f48daa909c7ad2a8deaa3), CC BY 4.0 | Separated paint, mirrors, calipers, rims, interior accent, carbon, exhaust and windows |
| bugatti-chiron/bugatti-chiron.glb | [ALIEEEN](https://sketchfab.com/3d-models/free-bugatti-chiron-374890e62c5a44e9a739ca638b6e0a18), CC BY 4.0 | Separated primary and secondary paint, spoiler, rims, calipers, carbon, interior accent, exhaust and windows |
| bmw-s1000rr-local-pilot/bmw-s1000rr-local-pilot.glb | [zuckerbaer](https://sketchfab.com/3d-models/bmw-s1000rr-obj-high-poly-16412b2f34454e1c964e7f5db71fae9b), CC BY 4.0 | Simplified older-generation prototype, regenerated UVs and illustrative materials for body, mirrors, rims, calipers, seat, trim and windscreen |
| motorverse-sport-motorcycle/motorverse-sport-motorcycle.glb | [tevy.dev](https://tevy.dev/models/sport-motorcycle), CC0 1.0 | Decoded textures, cleaned geometry, separated body, rims, mirrors and windscreen on unbranded concept |

[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) reflect supplied metadata. Public approval still requires independent provenance and variant checks. Porsche remains inspection-only. No replacement parts are included.

The viewer uses the named material groups across all matching meshes. Overrides remove the cloned base colour map only. Factory view uses the unchanged original. Side projection uses the primary paint shell's bounds and a separate overlay with generated texture coordinates. Artwork can mirror on the opposite side, stretch on curves or break at panel gaps. No physical wrap or fitment accuracy is implied.

With outbound mail disabled and TEST_URL set to the local frontend, run `python tests/booking_browser.py` with the new flag to exercise all four models against disposable PostgreSQL. Unset the new flag for the existing Yamaha scenario.

## Phase 12K — Porsche 911 Carrera 4S

Use the Phase 12J local flag and migration above. Keep `.cache/studio-assets/porsche-911-carrera-4s/porsche-911-carrera-4s.glb`, mapping, credits and previews private. Open `/configurator/porsche-911-carrera-4s` or choose Cars / Porsche / 911 Carrera 4S. This standalone Studio build has no catalogue ID. The GT3 RS remains photography-only. Set `MV_TEST_PILOT=porsche-911-carrera-4s` to run just this vehicle in the isolated Studio browser suite.

[Original Carrera 4S](https://sketchfab.com/3d-models/free-porsche-911-carrera-4s-d01b254483794de3819786d93e0e1ebf) by [Karol Miklas / Lionsharp Studios](https://sketchfab.com/karolmiklas), supplied via [PlayCanvas](https://github.com/playcanvas/web-components/tree/main/examples/assets/models). The original and prepared model carry [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Preparation decoded Draco, converted WebP to PNG, split material groups and detached the shadow/credit card. Studio displays the attribution and licence. No endorsement is implied.

The 17,558,964-byte GLB uses 12 mapped meshes for body paint, independent front/rear rims and calipers, window tint and headlight lens tint. Livery uses the shared side projection. Original clearcoat retained. Exact year unknown. No beam simulation or component swaps.

## Phase 12L - Advanced 3D Workshop (2026-12-31)

The six local pilots reuse the existing gated GLBs and credits. Keep the renderer lazy. The API in `backend/app/services/studio_pilots.py` lists valid modules and surfaces. Match these IDs to `frontend/src/features/configurator/parts.ts` and `surfaces.ts`. Recheck mesh names, disc separation, steering, mounts and projection depths in millimetres whenever a GLB changes.

| Local pilot | Independent front and rear wheel designs | Other geometry | Artwork beyond left/right and windscreen |
| --- | --- | --- | --- |
| Porsche 911 Carrera 4S | Five, ten, mesh, racing | Car aero, steered front hubs | Bonnet, roof |
| Lamborghini Revuelto | Five, ten, mesh, racing | Car aero | Bonnet, roof |
| Bugatti Chiron | Five, ten, mesh, racing | Car aero over retained deck | Bonnet, roof |
| Yamaha YZF-R1M | Three, five, racing | Screens, mirrors, winglets | Tank, tail |
| BMW S 1000 RR older prototype | Three, five, racing | Screens, mirrors | Tank, tail |
| MOTORVERSE concept | Three, five, racing | Screens, mirrors, winglets | Tank, tail |

Car aero includes removable ducktail, sport or GT additions and separate sport splitter, skirts and diffuser. The original deck stays intact. These are original visual designs. No physical fitment or model-year certification is implied.

Choose Livery Artwork, select the surface and add text or a number. Click the panel or sheet to move it. Copy to the opposite side for an independently editable layer. Check MOTORVERSE and 46 from both profiles after changing mounts. Legacy layers without a surface retain their original mapping. Garage uses existing component IDs and optional layer surface and opacity fields. No database migration is needed.
