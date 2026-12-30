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
- Only after review, register a local /models/<slug>.glb, credit and licence in frontend/src/features/configurator/registry.ts. Test geometry, orbit, zoom, camera presets, contact shadows, environment reflections, mobile frame times, context loss and return to photography. Update registry tests to reflect approved assets. No model has passed this gate yet.

## Photography

The ignored private preview manifest has one reference per catalogue entry. Two fictional demo entries use illustrative references. The remaining references still require individual trim, year and rights confirmation. Only photographed views are selectable. Red, blue and other visible colour descriptions describe those images and imply no factory availability. The credited public map has photography for 17 slugs, including details and historical references. The Porsche artist rendering is excluded. Uncovered public entries show an unavailable state. Use a clean release tree without private previews as described in DEPLOYMENT_READINESS.md.
