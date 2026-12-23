# PostgreSQL 17 logical schema

Every table has UUID id PK, created_at and updated_at timestamptz default now, update timestamp maintained on write. Required unless marked ?. References below are UUID FKs. U means unique. Use text with explicit length checks, positive numeric specs and bigint USD cents. Store UTC instants, display in dealer IANA zone.

|Table|Fields and constraints|
|---|---|
|users|email_normalized U, password_hash, display_name, role in member/admin, disabled_at?|
|sessions|user_id, token_digest U, csrf_digest, last_seen_at, expires_at > created_at, revoked_at?|
|brands|slug U, name U|
|categories|slug U, name, kind car/bike, U(id,kind)|
|vehicles|brand_id, category_id, kind, FK(category_id,kind), series_id?, slug U, name, road_legal boolean, base_cents >=0, revision int >0, archived_at?|
|vehicle_specs|vehicle_id U, power_kw?, torque_nm?, mass_kg?, top_kmh?, zero_100_s?, displacement_cc?, battery_kwh?, source, demo boolean, mass_basis? required with mass|
|vehicle_media|vehicle_id, local_path U, type image/glb/poster, alt, position >=0, license_ref, manifest JSONB?, U(vehicle_id,type,position)|
|configuration_options|vehicle_id, group_key, code, target_node, material, delta_cents >=0, active, U(vehicle_id,group_key,code), U(id,vehicle_id,group_key)|
|configurations|vehicle_id, user_id, revision, total_cents >=0, label, U(id,vehicle_id), U(id,user_id,vehicle_id)|
|configuration_items|configuration_id, vehicle_id, option_id, group_key, snapshot_cents >=0, U(configuration_id,group_key), composite FKs to configuration and option with matching vehicle and group|
|garage_items|user_id, vehicle_id, configuration_id?, composite FK(configuration_id,user_id,vehicle_id), UNIQUE NULLS NOT DISTINCT(user_id,vehicle_id,configuration_id)|
|dealerships|name, city, timezone, archived_at?, U(name,city)|
|booking_slots|dealership_id, vehicle_id, starts_at, ends_at = starts_at + 1 hour, enabled, U(dealership_id,vehicle_id,starts_at), U(id,starts_at)|
|bookings|user_id, slot_id, starts_at, FK(slot_id,starts_at), request_key UUID, request_digest, cancelled_at?, U(user_id,request_key)|
|motorsport_series|slug U, name, description|
|circuits|slug U, name, country, length_m >0|
|series_circuits|series_id, circuit_id, U(series_id,circuit_id)|
|audit_logs|actor_id?, action, resource_type, resource_id?, trace_id, redacted_changes JSONB|
|rate_windows|scope, key_digest, window_start, hits >=0, U(scope,key_digest,window_start)|

```mermaid
erDiagram
 users ||--o{ sessions : owns
 users ||--o{ configurations : saves
 users ||--o{ garage_items : collects
 users ||--o{ bookings : reserves
 users o|--o{ audit_logs : acts
 brands ||--o{ vehicles : makes
 categories ||--o{ vehicles : groups
 vehicles ||--o| vehicle_specs : describes
 vehicles ||--o{ vehicle_media : displays
 vehicles ||--o{ configuration_options : offers
 vehicles ||--o{ configurations : supports
 configurations ||--|{ configuration_items : contains
 configuration_options ||--o{ configuration_items : selects
 vehicles ||--o{ garage_items : appears
 configurations o|--o| garage_items : links
 dealerships ||--o{ booking_slots : hosts
 vehicles ||--o{ booking_slots : available
 booking_slots ||--o{ bookings : history
 motorsport_series o|--o{ vehicles : races
 motorsport_series ||--o{ series_circuits : visits
 circuits ||--o{ series_circuits : hosts
```
Rate windows are independent. Restrict referenced deletes by default. Cascade sessions and garage entries on owner deletion, items on build deletion, media/spec rows on vehicle deletion and join rows on parent deletion. Set audit actor null on removal. Archive catalog entities, disable users and cancel bookings to preserve history. Immutable option identities and slot times. Save build, items and garage link atomically under vehicle revision lock. Update options and increment revision in one transaction.

## Reservation invariant
One demo unit per dealer/model. Require whole UTC hour starts via CHECK on epoch modulo 3600. Same fixed interval across all dealers prevents partial overlaps.
```sql
CREATE UNIQUE INDEX active_slot ON bookings(slot_id) WHERE cancelled_at IS NULL;
CREATE UNIQUE INDEX active_driver ON bookings(user_id, starts_at) WHERE cancelled_at IS NULL;
```
```mermaid
sequenceDiagram
 participant S as Service
 participant D as PostgreSQL
 S->>D: BEGIN READ COMMITTED, check user and request key
 S->>D: Lock vehicle, dealer then slot FOR UPDATE
 S->>D: Recheck key, active flags, legality and future time
 alt matching replay
 D-->>S: Return original reservation
 else eligible new request
 S->>D: Insert booking and audit, commit
 else invalid or unique conflict
 S->>D: Roll back, reread key in fresh transaction
 D-->>S: Matching replay or conflict
 end
```
Reused key with changed payload returns 409. Cancellation locks slot then booking, checks owner or admin and future time, stamps cancellation and audit together. Block archival or eligibility changes with future active bookings. Index FK prefixes, active vehicle(kind,brand_id,category_id,base_cents,id), session expiry, slots(vehicle_id,dealership_id,starts_at), bookings(user_id,starts_at DESC), audit(resource_type,resource_id,created_at). Use Alembic reviewed expand/backfill/contract revisions, separate idempotent demo seed, test fresh upgrade and rollback on disposable DB, snapshot before destructive changes.

_MOTORVERSE / Foundation_
