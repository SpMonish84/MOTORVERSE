# Studio 2.0 asset requirements

The old GT and R-Sport designs use procedural body sections, shared materials, simplified parts and an SVG fallback. Neither has manufacturer geometry. They remain separate original concepts for saved builds. No approved model files were found in the local media or public model directories.

## Required model registry

Every entry below is missing. Supply one validated GLB per slug. Match the catalogue variant and reference market. For records without a year, document the generation, model year and market and resolve them against the catalogue before approval.

| Catalogue slug | Required asset |
| --- | --- |
| porsche-911-gt3-rs | Porsche 911 GT3 RS, confirm generation and aero package |
| ferrari-296-gtb | Ferrari 296 GTB coupe |
| lamborghini-revuelto | Lamborghini Revuelto |
| yamaha-r1m-2015 | Yamaha YZF-R1M 2015 Europe |
| yamaha-r1m-2020 | Yamaha YZF-R1M 2020 Japan |
| yamaha-r1m-2025 | Yamaha YZF-R1M 2025 Japan |
| kawasaki-ninja-h2r | Kawasaki Ninja H2R closed-course version |
| bmw-s-1000-rr | BMW S 1000 RR 2025 |

## Acceptance before enabling 3D

- Prefer glTF 2.0 packaged as a self-contained GLB. Use metres, Y up, nose along positive X, wheels at ground level. Preserve audited dimensions, mirrors, fairings, badges and interiors. Use metallic-roughness PBR, UVs and normals. Separate paint and trim. Require documented factory paint references before enabling material changes.
- Target at most 8 MiB per initial model, 150k visible triangles, 80 draw calls and 2048 px textures (1024 px for minor parts). Use embedded optimized maps. No external buffers, decoder downloads or remote texture dependencies. Profile the actual file on mobile before release.
- Record the creator, source, dated licence, permission evidence, attribution, trademark and livery rights, allowed edits, commercial web use, downloadable redistribution rights, SHA-256 and reviewer in the asset ledger. Reject unclear rights. Obtain separate clearance for every photo and derivative.
- Only after review, register a local /models/<slug>.glb, credit and licence in backend/app/workshop.json. Test geometry, orbit, zoom, camera presets, contact shadows, environment reflections, mobile frame times, context loss and return to photography. Update registry tests to reflect approved assets. No model has passed this gate yet.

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
