# MOTORVERSE / PostgreSQL 17 / mv0001

19 domain tables plus alembic_version. SQLAlchemy Core is authoritative for columns and relationships. Migration SQL adds the reservation and immutable slot triggers. UUID keys default to gen_random_uuid(). Timezone-aware timestamps default to now(), updated_at advances on Core updates. Raw SQL writers must maintain it explicitly.

## Entity relationships
```mermaid
erDiagram
 users o|--o{ audit_logs : actor_id
 dealerships ||--o{ booking_slots : dealership_id
 vehicles ||--o{ booking_slots : vehicle_id
 booking_slots ||--o{ bookings : slot_id
 users ||--o{ bookings : user_id
 configurations ||--o{ configuration_items : configuration_id
 configuration_options ||--o{ configuration_items : option_id
 vehicles ||--o{ configuration_options : vehicle_id
 users ||--o{ configurations : user_id
 vehicles ||--o{ configurations : vehicle_id
 configurations o|--o| garage_items : configuration_id
 users ||--o{ garage_items : user_id
 vehicles ||--o{ garage_items : vehicle_id
 configuration_options ||--o{ option_conflicts : first_id
 configuration_options ||--o{ option_conflicts : second_id
 vehicles ||--o{ option_conflicts : vehicle_id
 circuits ||--o{ series_circuits : circuit_id
 motorsport_series ||--o{ series_circuits : series_id
 users ||--o{ sessions : user_id
 vehicles ||--o{ vehicle_media : vehicle_id
 vehicles ||--o| vehicle_specs : vehicle_id
 brands ||--o{ vehicles : brand_id
 categories ||--o{ vehicles : category_id
 motorsport_series o|--o{ vehicles : series_id
```

## Business rules

- Store dimensions in mm, mass in kg, volume in litres or cm³, power in kW, torque in Nm, speed in km/h and elapsed times in seconds unless otherwise suffixed. Separate dry and kerb power ratios in kW/t. Unknown values stay NULL. Keys ending _cents are integer minor units. Only demo USD is seeded.
- Category and vehicle kinds match by composite FK. Public reads exclude unpublished and archived vehicles. Media stores licensed storage keys and metadata only. Keep option revisions and vehicle revision synchronized in future admin transactions.
- A slot reserves one unit per dealer and model for one whole UTC hour. Conditional unique indexes serialize active reservations for slot and driver-hour. The reservation trigger locks eligible slot, dealer and vehicle rows FOR SHARE and rejects unavailable, past or competition bookings. Cancellation retains history and releases both indexes. Slot identity is immutable. Future admin changes must check outstanding reservations before disabling entities.
- No booking write API yet. Future service should verify owner, lock rows in a consistent order, recheck request digest, commit reservation and audit atomically, map uniqueness conflicts to 409 and replay matching keys. Rate limiting storage is deferred until authentication.

## Reservation transaction
```mermaid
sequenceDiagram
 Service->>PostgreSQL: Begin and validate user and request key
 Service->>PostgreSQL: Insert reservation
 PostgreSQL->>PostgreSQL: Check eligibility and active unique indexes
 alt valid
  PostgreSQL-->>Service: Commit with audit
 else conflict
  PostgreSQL-->>Service: Roll back and resolve replay or conflict
 end
```

## Schema inventory

Snapshot of PostgreSQL definitions. ? denotes nullable. All tables include id, created_at and updated_at. Primary and unique constraints automatically create indexes.

### audit_logs

`actor_id?`, `action`, `resource_type`, `resource_id?`, `trace_id`, `redacted_changes`

```sql
FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
CREATE INDEX audit_lookup ON public.audit_logs USING btree (resource_type, resource_id, created_at)
CREATE INDEX ix_audit_logs_actor_id ON public.audit_logs USING btree (actor_id)
```

### booking_slots

`dealership_id`, `vehicle_id`, `starts_at`, `ends_at`, `enabled`

```sql
CHECK (((ends_at = (starts_at + '01:00:00'::interval)) AND (mod(EXTRACT(epoch FROM starts_at), (3600)::numeric) = (0)::numeric)))
FOREIGN KEY (dealership_id) REFERENCES dealerships(id) ON DELETE RESTRICT
FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE RESTRICT
UNIQUE (dealership_id, vehicle_id, starts_at)
UNIQUE (id, starts_at)
CREATE INDEX ix_booking_slots_dealership_id ON public.booking_slots USING btree (dealership_id)
CREATE INDEX ix_booking_slots_vehicle_id ON public.booking_slots USING btree (vehicle_id)
```

### bookings

`user_id`, `slot_id`, `starts_at`, `request_key`, `request_digest`, `cancelled_at?`

```sql
FOREIGN KEY (slot_id, starts_at) REFERENCES booking_slots(id, starts_at)
FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT
UNIQUE (user_id, request_key)
CREATE UNIQUE INDEX active_driver ON public.bookings USING btree (user_id, starts_at) WHERE (cancelled_at IS NULL)
CREATE UNIQUE INDEX active_slot ON public.bookings USING btree (slot_id) WHERE (cancelled_at IS NULL)
CREATE INDEX ix_bookings_user_id ON public.bookings USING btree (user_id)
```

### brands

`slug`, `name`

```sql
UNIQUE (name)
UNIQUE (slug)
```

### categories

`slug`, `name`, `kind`

```sql
CHECK ((kind = ANY (ARRAY['car'::text, 'bike'::text])))
UNIQUE (id, kind)
UNIQUE (slug)
```

### circuits

`slug`, `name`, `country`, `length_m?`

```sql
CHECK ((length_m > 0))
UNIQUE (slug)
```

### configuration_items

`configuration_id`, `vehicle_id`, `option_id`, `group_key`, `snapshot_cents`

```sql
CHECK ((snapshot_cents >= 0))
FOREIGN KEY (configuration_id, vehicle_id) REFERENCES configurations(id, vehicle_id) ON DELETE CASCADE
FOREIGN KEY (option_id, vehicle_id, group_key) REFERENCES configuration_options(id, vehicle_id, group_key)
UNIQUE (configuration_id, group_key)
```

### configuration_options

`vehicle_id`, `group_key`, `code`, `target_node`, `material`, `delta_cents`, `active`, `is_default`

```sql
CHECK ((delta_cents >= 0))
FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE RESTRICT
UNIQUE (id, vehicle_id)
UNIQUE (id, vehicle_id, group_key)
UNIQUE (vehicle_id, group_key, code)
CREATE UNIQUE INDEX active_default ON public.configuration_options USING btree (vehicle_id, group_key) WHERE (active AND is_default)
CREATE INDEX ix_configuration_options_vehicle_id ON public.configuration_options USING btree (vehicle_id)
```

### configurations

`vehicle_id`, `user_id`, `revision`, `total_cents`, `label`

```sql
CHECK (((revision > 0) AND (total_cents >= 0)))
FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT
FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE RESTRICT
UNIQUE (id, user_id, vehicle_id)
UNIQUE (id, vehicle_id)
CREATE INDEX ix_configurations_user_id ON public.configurations USING btree (user_id)
CREATE INDEX ix_configurations_vehicle_id ON public.configurations USING btree (vehicle_id)
```

### dealerships

`name`, `city`, `timezone`, `archived_at?`

```sql
UNIQUE (name, city)
```

### garage_items

`user_id`, `vehicle_id`, `configuration_id?`

```sql
FOREIGN KEY (configuration_id, user_id, vehicle_id) REFERENCES configurations(id, user_id, vehicle_id)
FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT
FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE RESTRICT
UNIQUE NULLS NOT DISTINCT (user_id, vehicle_id, configuration_id)
CREATE INDEX ix_garage_items_user_id ON public.garage_items USING btree (user_id)
CREATE INDEX ix_garage_items_vehicle_id ON public.garage_items USING btree (vehicle_id)
```

### motorsport_series

`slug`, `name`, `description?`

```sql
UNIQUE (slug)
```

### option_conflicts

`vehicle_id`, `first_id`, `second_id`

```sql
FOREIGN KEY (first_id, vehicle_id) REFERENCES configuration_options(id, vehicle_id)
FOREIGN KEY (second_id, vehicle_id) REFERENCES configuration_options(id, vehicle_id)
FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE RESTRICT
CHECK ((first_id < second_id))
UNIQUE (first_id, second_id)
CREATE INDEX ix_option_conflicts_vehicle_id ON public.option_conflicts USING btree (vehicle_id)
```

### series_circuits

`series_id`, `circuit_id`

```sql
FOREIGN KEY (circuit_id) REFERENCES circuits(id) ON DELETE CASCADE
FOREIGN KEY (series_id) REFERENCES motorsport_series(id) ON DELETE CASCADE
UNIQUE (series_id, circuit_id)
CREATE INDEX ix_series_circuits_circuit_id ON public.series_circuits USING btree (circuit_id)
CREATE INDEX ix_series_circuits_series_id ON public.series_circuits USING btree (series_id)
```

### sessions

`user_id`, `token_digest`, `csrf_digest`, `last_seen_at`, `expires_at`, `revoked_at?`

```sql
FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
CHECK ((expires_at > created_at))
UNIQUE (token_digest)
CREATE INDEX ix_sessions_user_id ON public.sessions USING btree (user_id)
CREATE INDEX session_expiry ON public.sessions USING btree (expires_at)
```

### users

`email_normalized`, `password_hash`, `display_name`, `role`, `disabled_at?`

```sql
UNIQUE (email_normalized)
CHECK ((role = ANY (ARRAY['member'::text, 'admin'::text])))
```

### vehicle_media

`vehicle_id`, `storage_key`, `type`, `mime`, `width?`, `height?`, `bytes?`, `position`, `alt`, `source`, `licence`, `attribution?`, `available`

```sql
FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE
UNIQUE (storage_key)
UNIQUE (vehicle_id, type, "position")
CHECK (((width > 0) AND (height > 0) AND (bytes > 0) AND ("position" >= 0)))
CHECK ((type = ANY (ARRAY['hero'::text, 'gallery'::text, 'thumbnail'::text, 'render'::text, 'glb'::text, 'gltf'::text, 'video'::text, 'audio'::text, 'environment'::text])))
CREATE INDEX ix_vehicle_media_vehicle_id ON public.vehicle_media USING btree (vehicle_id)
```

### vehicle_specs

`vehicle_id`, `engine_configuration?`, `aspiration?`, `cooling?`, `front_suspension?`, `rear_suspension?`, `front_brakes?`, `rear_brakes?`, `tyres?`, `motor_configuration?`, `range_standard?`, `displacement_cc?`, `cylinders?`, `power_kw?`, `torque_nm?`, `max_rpm?`, `compression_ratio?`, `top_kmh?`, `zero_100_s?`, `zero_200_s?`, `braking_100_m?`, `length_mm?`, `width_mm?`, `height_mm?`, `wheelbase_mm?`, `clearance_mm?`, `kerb_kg?`, `dry_kg?`, `seat_height_mm?`, `gears?`, `tank_l?`, `battery_kwh?`, `charge_min?`, `range_km?`, `source_url`, `checked_on`

```sql
FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE
CHECK ((battery_kwh > (0)::numeric))
CHECK ((braking_100_m > (0)::numeric))
CHECK ((charge_min > (0)::numeric))
CHECK ((clearance_mm > (0)::numeric))
CHECK ((compression_ratio > (0)::numeric))
CHECK ((cylinders > (0)::numeric))
CHECK ((displacement_cc > (0)::numeric))
CHECK ((dry_kg > (0)::numeric))
CHECK ((gears > (0)::numeric))
CHECK ((height_mm > (0)::numeric))
CHECK ((kerb_kg > (0)::numeric))
CHECK ((length_mm > (0)::numeric))
CHECK ((max_rpm > (0)::numeric))
CHECK ((power_kw > (0)::numeric))
CHECK ((range_km > (0)::numeric))
CHECK ((seat_height_mm > (0)::numeric))
CHECK ((tank_l > (0)::numeric))
CHECK ((top_kmh > (0)::numeric))
CHECK ((torque_nm > (0)::numeric))
CHECK ((wheelbase_mm > (0)::numeric))
CHECK ((width_mm > (0)::numeric))
CHECK ((zero_100_s > (0)::numeric))
CHECK ((zero_200_s > (0)::numeric))
UNIQUE (vehicle_id)
CREATE INDEX ix_vehicle_specs_vehicle_id ON public.vehicle_specs USING btree (vehicle_id)
```

### vehicles

`slug`, `name`, `brand_id`, `category_id`, `kind`, `series_id?`, `model_year?`, `variant?`, `description?`, `short_description?`, `country?`, `production_status?`, `fuel?`, `transmission?`, `drivetrain?`, `road_legal?`, `competition_only`, `test_drive`, `test_ride`, `configurable`, `featured`, `published`, `base_cents?`, `currency?`, `demo_price`, `verification`, `source_url?`, `checked_on?`, `revision`, `archived_at?`

```sql
FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE RESTRICT
FOREIGN KEY (category_id, kind) REFERENCES categories(id, kind)
FOREIGN KEY (series_id) REFERENCES motorsport_series(id) ON DELETE RESTRICT
UNIQUE (slug)
CHECK (((NOT (test_drive OR test_ride)) OR ((road_legal IS TRUE) AND (NOT competition_only) AND (((kind = 'car'::text) AND test_drive AND (NOT test_ride)) OR ((kind = 'bike'::text) AND test_ride AND (NOT test_drive))))))
CHECK (((verification = 'incomplete'::text) OR ((source_url IS NOT NULL) AND (checked_on IS NOT NULL))))
CHECK (((base_cents >= 0) AND ((base_cents IS NULL) = (currency IS NULL)) AND ((NOT configurable) OR (base_cents IS NOT NULL))))
CHECK (((NOT competition_only) OR (road_legal IS FALSE)))
CHECK (((model_year >= 1885) AND (model_year <= 2200)))
CHECK ((revision > 0))
CHECK ((verification = ANY (ARRAY['incomplete'::text, 'partial'::text, 'verified'::text])))
CREATE INDEX catalog_public ON public.vehicles USING btree (kind, category_id, base_cents, id) WHERE (published AND (archived_at IS NULL))
CREATE INDEX ix_vehicles_brand_id ON public.vehicles USING btree (brand_id)
CREATE INDEX ix_vehicles_series_id ON public.vehicles USING btree (series_id)
```

## Discovery · 2026-12-23

No schema change or new index. Alembic remains at mv0001. The development seed applies app/evidence.py only to eligible untouched revision-one rows without existing evidence. A second run updated zero rows. The [40-row register](SPECIFICATIONS.csv) records individual values, market and access date. Eight entries have partial evidence and 32 are incomplete. The Ferrari 296 GTB power applies to Qualify mode. Two USD simulations remain separate from verified specifications. No Indian price conversion was made.

## Vehicle showrooms · 2026-12-23

No new tables, migration or seed writes. The public showroom query uses the existing one-to-one specification relationship. backend/app/showroom.json contains secondary evidence loaded once per application process. Only a matching variant, model year and original source unlock that evidence. Additional fields from the same source and year fill gaps. Other references remain separate.

The register has 40 vehicle rows. Eight are partial and 32 have no verified fields. Full verification requires an exact variant, market and model year, a reviewed manufacturer source for every applicable technical group and no unresolved discrepancies. Zero entries meet this definition. The original 19 field observations plus 43 additional observations include three repeated power values. That gives 59 distinct model and field pairs. BMW Motorrad Italy's undated technical sheets remain separate from its MY25 price list. Porsche's German dimensions belong to the EU reference. Avoid attributing these figures to another market or year. Preserve both source contexts when reviewing later changes.

## Yamaha archive and studio · 2026-12-24

Revision mv0002 adds vehicle_heritage, keyed by vehicle_id with a cascading foreign key, family and a JSONB release document. The vehicle row links brand, category, competition classification and existing spec storage. A single document keeps regional colours, edition IDs, provenance and photograph keys with the release. Edition IDs are checked across the curated fixtures in tests. Their uniqueness is not enforced inside JSON by PostgreSQL.

Use alembic upgrade head before python -m app.seed --development. Only the importer adds records. On an isolated database the test suite upgrades, downgrades and upgrades again. Downgrading drops the archive table and its metadata while the imported vehicles survive. Back up before any real rollback. Restore that metadata from backup before reusing the importer because existing slugs are skipped.

## MOTORVERSE Studio · 2026-12-24

No database migration is required. Two versioned concept definitions live outside retail inventory and use the existing option schema and server quote calculation. There are still 105 published catalogue vehicles. Local build names and drafts stay on the device. Existing PostgreSQL garage references, revisions and option conflict rows remain intact.
