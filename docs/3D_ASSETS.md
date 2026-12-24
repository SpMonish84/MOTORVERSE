# Studio asset approval register

Reviewed 24 December 2026. The two approved designs are original MOTORVERSE concepts constructed from local TypeScript. The repository contains no third-party vehicle mesh. The site can run without a model host, API credential, HDRI or external texture. No manufacturer endorsement is implied.

| Approved vehicle | Author and source | Identity | Transfer | Materials | Full / low triangles |
|---|---|---|---|---:|---:|
| R-Sport | MOTORVERSE · [sport.ts](../frontend/src/features/configurator/sport.ts) | Original supersport | No GLB | 20 | 62,592 / 22,816 |
| GT | MOTORVERSE · [gt.ts](../frontend/src/features/configurator/gt.ts) | Original coupe | No GLB | 16 | 75,300 / 26,964 |

Project-authored geometry, SVG illustrations and generated textures accompany the source code. No additional third-party asset attribution or independent asset licence applies to these concepts. There is no source binary to compress. The numbers above count selected default meshes, excluding floor, shadows and lighting. See [measurements](GRAPHICS_PERFORMANCE.md). Names in the [manifest](../frontend/src/features/configurator/manifest.ts) describe Studio options.

## Branded candidates held out of the build

| Priority | Candidate and source | Author | Listing | Reason held |
|---|---|---|---|---|
| Yamaha R15M | [Toy Bike · Yamaha R15 inspired](https://sketchfab.com/3d-models/toy-bike-yamaha-r15-inspired-ef595d6df0fb49a483e0acf23ac49df5) | Zeena | CC BY | Toy interpretation, no matching M variant |
| Yamaha R1M | [Yamaha R1M](https://sketchfab.com/3d-models/yamaha-r1m-cc5e33e96a6241afa88ec00cd6867b80) | shindedhirendra780 | CC BY | 2.7M triangles, incomplete texture set and unverified generation |
| Porsche 911 GT3 RS | [Porsche 911 GT3 RS](https://sketchfab.com/3d-models/porsche-911-gt3-rs-73a595bff7d5498fa1891c4a78787d26) | musiss | CC BY | 368.8k triangles, no verified generation or editable group inventory |
| Yamaha R15 V4 | [Toy Bike · Yamaha R15 inspired](https://sketchfab.com/3d-models/toy-bike-yamaha-r15-inspired-ef595d6df0fb49a483e0acf23ac49df5) | Zeena | CC BY | Toy interpretation, no V4 match |
| Ducati Panigale V4 | [Ducati Panigale V4](https://sketchfab.com/3d-models/ducati-panigale-v4-47f87e3d70f644289e34cbff91255d0c) | ROY | CC BY | 373.6k triangles, unverified trim and texture provenance |
| BMW S 1000 RR | [BMW S1000 RR](https://sketchfab.com/3d-models/bmw-s1000-rr-1873aed292d6465694119bd81860a0c2) | VTX | CC BY-NC-SA | Noncommercial restrictions and unverified generation |
| Lamborghini Revuelto | [Free Lamborghini Revuelto](https://sketchfab.com/3d-models/free-lamborghini-revuelto-cf52245eb68f48daa909c7ad2a8deaa3) | ALIEEEN | CC BY | 91.7k triangles. Promising candidate. No inspectable package obtained |
| Ferrari 296 GTB | [Ferrari 296 Widebody](https://sketchfab.com/3d-models/ferrari-296-widebody-ecd46066cc6d4eba9569937491b24b2a) | blakebella | CC BY-NC-ND | Modified vehicle and restricted base-car use |

Individual pages describe licence families. The CC BY listings can support reuse with attribution under their applicable terms. The [CC BY 4.0 deed](https://creativecommons.org/licenses/by/4.0/) illustrates the permissions for copying, embedding and adapting licensed work. Confirm the precise version with the downloaded archive and check third-party textures, marks and rights independently. Noncommercial and no-derivatives restrictions conflict with the intended flexible portfolio distribution or optimisation. These candidates carry no approved configurable components.

The official download endpoint returned no usable package for R1M, GT3 RS, Panigale or Revuelto during the check. No preview extraction was used. File bytes, texture dimensions, materials and post-optimisation metrics for candidates remain unknown. Before importing any model, retain its rights and attribution, inspect scale and pivots, reject untrusted external resources, and compare its exact year, model and trim. Confirm permission to modify and redistribute the converted model and textures in both public Git and a client-side app. Keep source archives outside Git.

## Original construction

The model axes use metres, positive X forward, Y up and Z across. The wheel centres align with tyre radii. Longitudinal profiles shape the main bodies. Bevelled panels, machined discs, ring sections and separate spoke sets preserve component boundaries. The GT measures about 4.617 m and R-Sport 2.080 m end to end. These are modelling dimensions. Surface weave is generated at 32 × 32, the shadow gradient at 128 × 128. The procedural light room uses a 64 or 128 cube-face setting. Geometry tiers control profile and bevel subdivisions, tyre segments and brake perforation counts.

To validate the inventory, run npm.cmd test -- configurator.spec -g "validate procedural" inside frontend. It builds each tier, checks declared groups and finite positions, enforces the triangle ceiling and verifies wheel visibility and tyre isolation. No URL-based texture or model loader is enabled.
