# REST contract • /api/v1

Only the two health endpoints are live. Other contracts are planned. JSON, UUID ids, RFC3339 UTC timestamps, integer cents in USD. Public by default. M requires session, A requires admin. All unsafe methods require trusted Origin and CSRF token. Never accept owner, computed totals or signup role. Reject unknown fields. Lists use page >=1 and size 1–48 default 12, return {items,page,size,total}. Stable id tie-break. GET/PATCH 200, create 201, DELETE 204 unless noted.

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
