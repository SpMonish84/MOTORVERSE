# Modular monolith • planned boundaries
```mermaid
flowchart TD
 Browser --> Edge[TLS proxy and body limits]
 Edge -->|pages| Next[Next server components]
 Edge -->|API v1| API[FastAPI middleware]
 Edge --> Static[Static images fonts GLBs]
 Next -->|internal read API| API
 API --> Catalog[Catalog and racing] & Auth[Identity and sessions] & Builds[Builder and garage] & Slots[Dealers and reservations] & Admin[Administration]
 Admin --> Catalog & Auth & Slots
 Builds --> Catalog
 Slots --> Catalog
 Auth & Builds & Slots & Catalog & Admin --> U[SQLAlchemy unit of work and audit]
 U --> PG[(PostgreSQL)]
```
One backend artifact. Feature routers own Pydantic DTOs, services own transactions, repositories own SQL. One synchronous SQLAlchemy Session per catalogue request in a FastAPI worker thread, REPEATABLE READ snapshot for consistent multi-query reads, context-managed close on all paths, bounded pool per process. No shared mutable user state in workers. Public SSR uses internal base URL. Forward cookies only to trusted internal origin on private reads. Browser writes directly through same origin. No Redis, workers, sockets or AI in P0. Keep module calls in process.

## Component ownership
```mermaid
flowchart TD
 Layout --> SkipLink & Header & Main & Footer
 Main --> Home & Catalog & Detail & Compare & Builder & Account & Series & Admin
 Home --> Hero & Spotlight & Split & Rail & Preview & Engineering & Series & GarageInvite
 Catalog --> Filters & Grid & Pager
 Grid & Rail --> VehicleCard
 Detail --> Gallery & SpecList & Actions
 Builder --> Options & Quote & Boundary
 Boundary --> LazyCanvas & ImageViewer
 Account --> AuthForm & Profile & Garage & BookingWizard
 Garage --> SavedBuild & History
 Admin --> ResourceTable & Editor & Audit
```
Server render content, metadata, initial results and specs. Client islands own gallery, accessible menus, motion and forms. URL owns filters, page and compare IDs. Local reducer owns draft option IDs. Use native fetch and form validation first. Add Query only for shared invalidation needs. Each segment reserves loading geometry, provides actionable empty state, retry and safe error ID. Unknown slugs return 404. Canvas failure swaps to static controls.

## Configuration
```mermaid
flowchart LR
 Manifest --> Check{WebGL and asset available?}
 Check -->|yes| Orbit
 Check -->|no| Poster
 Orbit & Poster --> Select --> Quote --> Review --> Save
 Save -->|changed price| Review
 Save -->|accepted| Garage --> Revalidate --> Select
```
Ignore stale quote responses by sequence. Restore archived choices read-only until replaced.

_MOTORVERSE / Foundation_

## Discovery · 2026-12-23

The Next.js (discovery) route group shares navigation and dialogs. features/discovery owns the catalogue, finder and vehicle UI. services/discovery validates API responses. stores/preferences hydrates local selections and presentation choices. URL parameters represent catalogue queries. The API applies public visibility before aggregation and ranking in PostgreSQL.

## Vehicle showrooms · 2026-12-23

The shared showroom server module validates kind and slug, requests the public FastAPI projection, and memoizes the result per render for both metadata and page content. The sitemap pages through published inventory. The browser reuses the existing Zustand store, comparison controls, TanStack Query client and related-vehicle endpoint. Ownership, dimensions, units and rider inputs are component-local. Specification search never sends queries to third parties.

## Yamaha archive and studio · 2026-12-24

The archive joins published vehicle rows to one release document each. Next renders the market and edition facets on the server and sends the displayed entries, initially twelve. Family pages use scoped reads and a 60-second revalidation window. The initial manufacturer index supports 100 releases. Extend the page fetch before importing another large batch. The comparison picker uses paged requests and cancellation. Shared comparisons validate the ID list before server rendering, hydrate the query cache and keep private inputs in the browser.

## MOTORVERSE Studio · 2026-12-24

A route-scoped dynamic import loads React Three Fiber, Three.js and local procedural geometry. The demand-rendered scene owns its meshes, OrbitControls, environment and textures. Zustand supplies the existing device preference. Immutable component state tracks the draft and undo stack. TanStack Query binds the concept manifest to the existing preview endpoint. Read [the studio guide](CONFIGURATOR.md).
