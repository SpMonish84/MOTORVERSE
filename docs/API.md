# REST contract • /api/v1

## Live routes

GET /health and /health/ready retain their original contracts. GET /brands, /categories, /vehicles, /vehicles/featured, /search, /dealerships, /motorsport/series and /motorsport/circuits return {items,total,page,size}. GET /brands/{slug} returns one brand. GET /vehicles/{slug} returns public vehicle details. Append /specifications, /media or /options for separate technical data, available assets or active options and exclusion pairs. Unknown specifications are null. Configurable means the price preview is available. No model files are served yet.

Lists default to 12, maximum 48, pages 1–10000. Vehicles and search share q, brand and category slugs, kind (car/bike), fuel, transmission, min_cents, max_cents, min_power, max_power (kW), min_cc, max_cc, year, road_legal, configurable and featured. Sort by name, year, price or power with optional minus prefix. Missing values last, UUID tie-break. GET /search?q=911&sort=-power is a demo query.

POST /compare takes {ids} with 2–4 unique UUIDs and returns ordered vehicles and metric rows. Each row reports key, unit, values, comparable and different. Only populated cells participate. Different range standards suppress range comparison. POST /configurations/preview takes vehicle_id, revision and option_ids. Omitted groups get defaults. Same group, inactive, foreign and excluded choices fail. Returns base_cents, lines, total_cents, currency, demo_price and revision. Both POST operations are stateless, HTTP 200.

```powershell
$api='http://localhost:8000/api/v1'
$machines=(Invoke-RestMethod "$api/vehicles/featured").items
Invoke-RestMethod "$api/compare" -Method Post -ContentType application/json -Body (@{ids=@($machines.id)} | ConvertTo-Json)
Invoke-RestMethod "$api/configurations/preview" -Method Post -ContentType application/json -Body (@{vehicle_id=$machines[0].id;revision=$machines[0].revision;option_ids=@()} | ConvertTo-Json)
```

Errors carry error.code, message and request_id. Missing records 404, obsolete revision 409, missing Content-Length or >64 KiB POST 413, query >4096 bytes 414, validation 422. See [OpenAPI](http://localhost:8000/docs). Reservation and admin POSTs require the account CSRF header and exact Origin.

## Simulated appointments · /api/v1

- Public GET /availability/{slug} lists compatible open slots in UTC. The UI displays Asia/Kolkata.
- POST /bookings accepts slot_id, vehicle_id, location_id and a UUID request_key. Replaying the same request returns the same id. A changed payload, taken slot, incompatible vehicle or customer overlap returns 409.
- GET /bookings accepts page and group (all, upcoming, completed, cancelled or past). GET /bookings/{id} and /calendar under that path require ownership. POST /bookings/{id}/move accepts the three selection IDs and returns the reservation to pending. POST /bookings/{id}/cancel releases the slot. Only future active bookings can move or cancel.
- Each location and vehicle pair has one resource. Fixed hour-aligned UTC slots, a composite foreign key and unique active indexes enforce capacity. Pending and confirmed reservations block capacity immediately.
- Admin GET /admin/overview, /admin/locations and paginated /admin/{vehicles,bookings,users,slots,activity} require a live administrator session. POST /admin/slots creates an hour. POST /admin/{vehicles,bookings,users,slots,locations}/{id} applies resource-specific changes. Confirmation requires a future pending reservation. Cancellation requires a reason. Completion and no-show require a finished appointment window. See OpenAPI for fields.

## Driver accounts · /api/v1

Use the same-origin proxy with cookies. GET /auth/csrf returns {token, account} with null account for guests. Send Origin and X-CSRF-Token on every account POST, including login. Bootstrap again after rotation. Empty actions accept {}. GET /account requires a session and returns id, display_name, email, vehicles and builds with simulated total_cents. Authentication errors use 401, CSRF 403, missing builds 404 and throttling 429.

|POST path|JSON fields or effect|
|---|---|
|/auth/register, /auth/login|email, password and display_name for registration only. Returns id with 201 or 200|
|/auth/logout, /auth/logout-all|Revoke current or all sessions|
|/account/profile|display_name and optional details, phone, email. Changing login identifiers requires current password in current.|
|/account/password|current and password|
|/account/garage/{vehicle_id}, /account/garage/{vehicle_id}/remove|Save or remove bookmark|
|/account/builds|name, slug (gt or r-sport), code (1. and eleven ordered choice digits). Repost to duplicate|
|/account/builds/{id}/rename, /account/builds/{id}/delete|name for rename, empty for delete|
|/account/import|vehicles as UUID array and builds as create payloads. Atomic, deduplicated by owner and content|

## Original release plan
The following design is a backlog. The live routes above supersede earlier method, path and response proposals. JSON, UUID ids, RFC3339 UTC timestamps, integer cents in USD. Public by default. M requires session, A requires admin. All unsafe methods require trusted Origin and CSRF token. Never accept owner, computed totals or signup role. Reject unknown fields. Lists use page >=1 and size 1–48 default 12, return {items,page,size,total}. Stable id tie-break. GET/PATCH 200, create 201, DELETE 204 unless noted.

|Method and path|Input → response|
|---|---|
|GET /health, /health/ready|{status}, readiness checks DB with timeout, 503 unavailable|
|GET /auth/csrf|{token} plus anonymous or session cookie|
|POST /auth/register|email,password,display_name → User and rotated session|
|POST /auth/login|email,password → 200 User and rotated session|
|POST /auth/logout M|revoke current session → 204|
|GET, PATCH /users/me M|optional display_name edit → User|
|GET /brands, /categories|kind? → list of id,slug,name|
|GET /vehicles|q up to 80 chars, kind, category, brand, road_legal, min_cents, max_cents, sort name/price/-price/power → Vehicle list|
|GET /vehicles/{slug}|Vehicle plus media, specs, configurable|
|GET /vehicles/{slug}/specs, /vehicles/{slug}/options|Spec or revision, groups with supported choices and deltas|
|GET /compare|ids comma-separated 2–4 distinct → vehicles in request order and metric rows|
|POST /vehicles/{slug}/quote|revision,option_ids → 200 Quote|
|POST /configurations M|vehicle_id,revision,option_ids,label → Build, auto-link garage|
|GET /configurations/{id} M|owner → Build plus unavailable choices and fresh Quote if valid|
|GET /garage M|owner list of id,Vehicle,Build?|
|PUT /garage/vehicles/{id} M|idempotent favorite → 200 entry|
|DELETE /garage/{id} M|remove owned entry and associated private build if present|
|GET /dealerships|vehicle_id → dealer list with zone|
|GET /booking-slots M|vehicle_id,dealership_id,local_date → available id,start,end in next 30 days|
|POST /bookings M|slot_id plus Idempotency-Key UUID → Booking, 200 replay|
|GET /bookings M|owner history → Booking list|
|DELETE /bookings/{id} M|owner cancellation, repeated cancellation safe|
|GET /motorsport/series, /motorsport/series/{slug}|summaries or detail with circuits and machines|
|GET, POST /admin/{resource} A|vehicles/categories/dealerships/booking-slots allowlist → list or created record|
|PATCH, DELETE /admin/{resource}/{id} A|validated editable fields with revision or archive/disable, reject active dependencies|
|GET /admin/users, /admin/bookings, /admin/audit-logs A|filtered paged records, no hashes|
|PATCH /admin/users/{id} A|role or disabled flag → User, protect last admin under lock|
|DELETE /admin/bookings/{id} A|cancel with audit|
|GET /admin/analytics A|counts of active users, vehicles and upcoming reservations|

User = id,email,display_name,role. Vehicle = id,slug,name,brand,category,kind,road_legal,base_cents,poster,demo. Spec uses DATABASE columns without internal ids. Compare rows carry key, unit, nullable values and comparability per cell. Quote = revision,base_cents,lines[{option_id,delta_cents}],total_cents. Build adds id,label,vehicle_id,option_ids. Booking = id,vehicle,dealer,starts_at,ends_at,status,simulated=true. Validate one active choice per required group, reject duplicates and mismatched vehicle IDs. Admin vehicle writes use catalog fields, validated nested specs and approved local media references only.

```mermaid
sequenceDiagram
 Browser->>API: GET auth/csrf
 API-->>Browser: token and cookie
 Browser->>API: POST bookings with cookie, token and key
 API->>Service: validated input and principal
 Service->>DB: reservation transaction
 DB-->>Service: outcome
 Service-->>API: typed DTO or domain error
 API-->>Browser: JSON and X-Request-ID
```
Errors use {"error":{"code":"slot_taken","message":"Choose another time","fields":{},"request_id":"..."}}. 400 malformed, 401 expired, 403 role/CSRF, 404 missing or foreign object, 409 conflict/stale revision, 413 too large, 422 invalid or competition-only, 429 Retry-After, 500 generic. Generate OpenAPI and /docs in development, diff schema in CI.

_MOTORVERSE / Foundation_

## Discovery · 2026-12-23

Under /api/v1 the vehicles collection accepts model slug, sourced and track flags, min_acceleration and max_acceleration in seconds. New sort options include recommended, brand and acceleration. Recommended puts featured entries first, then specification availability with deterministic ties. Search normalizes separators.

- GET /discovery/facets?kind=car returns public choices and bounds. Use bike for motorcycles.
- POST /discovery/selection accepts an ids array of 1 to 48 UUIDs. It deduplicates while retaining order and skips unavailable records.
- POST /discovery/recommend accepts e.g. `{"kind":"both","purpose":"weekend","priority":"handling","mandatory":false,"road":false}`. Optional category uses a slug. Optional budget uses simulated USD cents. A mandatory budget excludes unknown or excessive prices. A road requirement admits only confirmed catalogue flags. Otherwise competition entries require track purpose.
- GET /vehicles/{slug}/similar excludes the source, retains kind and competition status, and preserves confirmed road eligibility.

The finder adds 5 for preferred category, 4 for purpose category, 3 for a matching budget, 2 for priority category and 1 for required road eligibility. See PURPOSE and PRIORITY in app/services/discovery.py for exact category sets. Similarity adds 5 for category, 3 for brand and 2 each for fuel, power and price. Numeric proximity means within 20% of the source. Price also requires matching currency and simulation status. Both endpoints return up to six positive matches with reasons, ordered by descending points then slug. Missing evidence earns no points.

## Vehicle showrooms · 2026-12-23

GET /api/v1/showrooms/{kind}/{slug} accepts car or bike and a canonical catalogue slug. The server returns vehicle and sheets. Each sheet contains title, market, nullable year, HTTPS source, checked date and a fields object with unit-qualified keys. No sheets means no applicable evidence. Wrong kind, archived, unpublished and unknown vehicles return 404. Malformed path parameters return 422. The public join reads vehicle and specification columns together. The existing detail, comparison and similar routes retain their contracts.

## Yamaha archive and studio · 2026-12-24

GET /api/v1/heritage/yamaha returns up to 100 published archive cards in slug order. Optional family=r15 selects a family. Offset accepts 0–10000. Cards omit the metrics map and expose power separately in kW. GET /api/v1/showrooms/bike/yamaha-r15m includes the full archive and source sheet. Older records have archive set to null.

POST /api/v1/compare/studio accepts the existing comparison request body with two to four distinct UUIDs under ids. It returns ordered showroom objects, 422 on duplicates or bad cardinality, and 404 for unavailable records. No user estimates are sent.

## MOTORVERSE Studio · 2026-12-24

GET /api/v1/configurations/concepts/{slug} accepts r-sport or gt and returns a stable UUID, revision, option catalog, conflicts, package guidance and a simulated USD base. Pass that UUID and up to 32 distinct option_ids to POST /api/v1/configurations/preview with revision 1. The existing preview response adds a rules array. See [examples](CONFIGURATION_RULES.md).

## Studio custom builds | Phase 12H

GET /api/v1/workshop/assets lists approved model capabilities. All other workshop calls require a member session. Writes use the existing Origin and CSRF checks. GET /api/v1/workshop lists only the caller's summaries. GET /api/v1/workshop/{id} reads one owned build. POST to the collection creates an independent build, including a duplicate. POST to its ID updates the same vehicle with the current revision, returning 409 on stale edits. POST to /api/v1/workshop/{id}/delete deletes the owned row. Missing or foreign IDs return 404 for authenticated callers.

Migration mv0006 adds workshop_builds with a user cascade, vehicle reference, timestamps, revision, name and JSONB config. Back up before downgrading because downgrade drops this table. Version 1 stores asset_version, component and material IDs, a photo basename, zoom, environment and ordered decals. Artwork supports 12 layers and one permission-confirmed PNG up to 1 MiB and 2048 pixels per side. The browser decodes to one 96 by 96 RGBA tile. The API accepts only its bounded base64 pixel data, never the original file. The existing 64 KiB JSON request limit remains. Up to 50 named builds per account are supported. Guest artwork is temporary until saved while signed in.

## Phase 12M - Account refinement and quality audit (2026-12-31)

GET /api/v1/account/profile requires an authenticated owner. It returns id, phone, created_at and details. POST /api/v1/account/profile keeps previous details when omitted. An explicit details object replaces the optional fields birth_date (YYYY-MM-DD), city, country, category (Cars or Motorcycles), manufacturer and portrait. The portrait is base64 of exactly 96 x 96 RGBA pixels. The browser verifies PNG or JPEG signatures and decoding, caps input at 2 MiB and discards file metadata. No public image URL exists. Removal, replacement and account erasure follow the user row. Contact changes recheck the password, clear recovery challenges and revoke other sessions.
