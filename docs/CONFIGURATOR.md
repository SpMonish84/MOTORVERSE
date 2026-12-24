# MOTORVERSE Studio

Open [/configurator](http://127.0.0.1:3105/configurator) and choose [R-Sport](http://127.0.0.1:3105/configurator/r-sport) or [GT](http://127.0.0.1:3105/configurator/gt). Both are concept vehicles. The launcher and garage use original illustrations. Existing detail pages identify their links as concept builds. Unknown slugs return 404 and known catalogue vehicles without approved geometry show a capability notice.

## Operation

Use pointer or touch orbit, wheel or pinch zoom, the camera menu, recenter, manual orbit toggle and fullscreen preview. Escape exits the preview. Presets include three-quarter front and rear, both sides, front, rear, overhead and wheel. R-Sport adds engine and cockpit. There is no detailed GT cabin view. The Orbit button starts rotation explicitly. User manipulation stops it.

Choose Midnight Studio, Pure White or Race Garage. Change the body colour and finish independently. Racing Red, Racing Blue, Midnight Black, Pearl White, Graphite Silver and Heritage Yellow are original Studio names. Gloss, matte, satin, metallic and a generated carbon-inspired weave change physical material properties. The fairing, tank and tail share the paint group. The car roof and bike guard may follow body paint or use black. Both models provide rims, wheel geometry, brakes, glazing, mirrors, seats and lights. Model packages are documented in [configuration rules](CONFIGURATION_RULES.md).

Show original reuses the same scene. The build summary compares the modified components and cost to defaults. Reset a component or the entire build. Undo and redo track up to 40 edits. Save PNG draws a fresh frame with an identifying footer, selections and simulated cost. Print summary also works in static mode.

## Persistence and failure handling

A build consists of a model slug and a revision 1 string with one digit per group in manifest insertion order. Preserve the order and list lengths or bump the version when changing existing indices. URLs carry only the code. Validate the length, indices and dependency before applying. A per-model local session restores the last edit. Named builds use mv-builds-1 with at most 32 items and 48 characters per name. Users can restore, duplicate and delete them. Local devices do not sync. A private build name, quote or image never enters a share URL. Pricing is recalculated on selection.

The client uses the existing Zustand low-data setting. Auto with low data, Static, a failed graphics import, unsupported WebGL or context loss use the labelled SVG side view. It illustrates the main options, not every material detail. All components and price controls remain accessible. Enable or retry 3D in the viewport. The rendering chunk is lazy. R3F owns a demand-driven renderer and controls dispose on unmount. The generated geometry, environmental map and textures are released by the owning scene. No model path or arbitrary file URL is read from a build.

## Adding a concept

Add a slug and typed groups in manifest.ts, assign a unique drawing function in geometry.ts, map material and visibility keys in materials.ts and supply a side illustration. Add the matching price table, stable identifiers and conflicts on the server. Update the route allowlist and the [approval register](3D_ASSETS.md). Exercise all defaults, switching and the missing-node path before exposing a new card. Real vehicles require independent rights and data review.
