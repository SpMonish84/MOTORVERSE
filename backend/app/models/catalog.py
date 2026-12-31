"""PostgreSQL Core metadata. Foreign keys describe the relational graph."""

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

metadata = sa.MetaData(
    naming_convention={
        "fk": "fk_%(table_name)s_%(column_0_N_name)s_%(referred_table_name)s",
        "uq": "uq_%(table_name)s_%(column_0_N_name)s",
        "pk": "pk_%(table_name)s",
        "ix": "ix_%(table_name)s_%(column_0_N_name)s",
    }
)
U = sa.UniqueConstraint
C = sa.CheckConstraint
F = sa.ForeignKeyConstraint
T = sa.DateTime(timezone=True)


def field(
    name: str,
    kind: type[sa.types.TypeEngine] | sa.types.TypeEngine = sa.Text,
    *,
    optional: bool = False,
    unique: bool = False,
) -> sa.Column:
    return sa.Column(name, kind, nullable=optional, unique=unique)


def ref(name: str, target: str, optional: bool = False, delete: str = "RESTRICT") -> sa.Column:
    return sa.Column(
        name, sa.UUID, sa.ForeignKey(target + ".id", ondelete=delete), nullable=optional, index=True
    )


def flag(name: str) -> sa.Column:
    return sa.Column(name, sa.Boolean, nullable=False, server_default=sa.false())


def table(name: str, *args: sa.Column | sa.Constraint) -> sa.Table:
    return sa.Table(
        name,
        metadata,
        sa.Column("id", sa.UUID, primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("created_at", T, nullable=False, server_default=sa.func.now()),
        sa.Column(
            "updated_at", T, nullable=False, server_default=sa.func.now(), onupdate=sa.func.now()
        ),
        *args,
    )


def named(name: str, *args: sa.Column | sa.Constraint) -> sa.Table:
    return table(name, field("slug", unique=True), field("name"), *args)


users = table(
    "users",
    field("email_normalized", unique=True),
    field("phone", optional=True, unique=True),
    field("profile", JSONB, optional=True),
    C("phone ~ '^[+][1-9][0-9]{6,14}$'"),
    field("otp_digest", optional=True),
    field("otp_sent_at", T, optional=True),
    sa.Column("otp_attempts", sa.Integer, nullable=False, server_default=sa.text("0")),
    field("reset_digest", optional=True),
    field("reset_until", T, optional=True),
    field("password_hash"),
    field("display_name"),
    field("role"),
    C("role in ('member','admin')"),
    field("disabled_at", T, optional=True),
)
sessions = table(
    "sessions",
    ref("user_id", "users", False, "CASCADE"),
    field("token_digest", unique=True),
    field("csrf_digest"),
    field("last_seen_at", T),
    field("expires_at", T),
    field("revoked_at", T, optional=True),
    C("expires_at>created_at"),
)
sa.Index("session_expiry", sessions.c.expires_at)
brands = named("brands", U("name"))
categories = named("categories", field("kind"), C("kind in ('car','bike')"), U("id", "kind"))
series = named("motorsport_series", field("description", optional=True))
circuits = named(
    "circuits", field("country"), field("length_m", sa.Integer, optional=True), C("length_m>0")
)
links = table(
    "series_circuits",
    ref("series_id", "motorsport_series", False, "CASCADE"),
    ref("circuit_id", "circuits", False, "CASCADE"),
    U("series_id", "circuit_id"),
)
vehicles = named(
    "vehicles",
    ref("brand_id", "brands"),
    field("category_id", sa.UUID),
    field("kind"),
    F(["category_id", "kind"], ["categories.id", "categories.kind"]),
    ref("series_id", "motorsport_series", True),
    field("model_year", sa.Integer, optional=True),
    C("model_year between 1885 and 2200"),
    *[
        field(k, optional=True)
        for k in [
            "variant",
            "description",
            "short_description",
            "country",
            "production_status",
            "fuel",
            "transmission",
            "drivetrain",
        ]
    ],
    field("road_legal", sa.Boolean, optional=True),
    flag("competition_only"),
    flag("test_drive"),
    flag("test_ride"),
    flag("configurable"),
    flag("featured"),
    flag("published"),
    C("not competition_only or road_legal is false"),
    C(
        "not (test_drive or test_ride) or (road_legal is true and not competition_only and ((kind='car' and test_drive and not test_ride) or (kind='bike' and test_ride and not test_drive)))"
    ),
    field("base_cents", sa.BigInteger, optional=True),
    field("currency", sa.String(3), optional=True),
    flag("demo_price"),
    C(
        "base_cents>=0 and ((base_cents is null)=(currency is null)) and (not configurable or base_cents is not null)"
    ),
    field("verification"),
    C("verification in ('incomplete','partial','verified')"),
    field("source_url", optional=True),
    field("checked_on", sa.Date, optional=True),
    C("verification='incomplete' or (source_url is not null and checked_on is not null)"),
    field("revision", sa.Integer),
    C("revision>0"),
    field("archived_at", T, optional=True),
)
sa.Index(
    "catalog_public",
    vehicles.c.kind,
    vehicles.c.category_id,
    vehicles.c.base_cents,
    vehicles.c.id,
    postgresql_where=sa.text("published AND archived_at IS NULL"),
)
NUMERIC = [
    "displacement_cc",
    "cylinders",
    "power_kw",
    "torque_nm",
    "max_rpm",
    "compression_ratio",
    "top_kmh",
    "zero_100_s",
    "zero_200_s",
    "braking_100_m",
    "length_mm",
    "width_mm",
    "height_mm",
    "wheelbase_mm",
    "clearance_mm",
    "kerb_kg",
    "dry_kg",
    "seat_height_mm",
    "gears",
    "tank_l",
    "battery_kwh",
    "charge_min",
    "range_km",
]
TEXT = [
    "engine_configuration",
    "aspiration",
    "cooling",
    "front_suspension",
    "rear_suspension",
    "front_brakes",
    "rear_brakes",
    "tyres",
    "motor_configuration",
    "range_standard",
]
specs = table(
    "vehicle_specs",
    ref("vehicle_id", "vehicles", False, "CASCADE"),
    U("vehicle_id"),
    *[field(k, optional=True) for k in TEXT],
    *[field(k, sa.Numeric(12, 3), optional=True) for k in NUMERIC],
    *[C(f"{k}>0", name=f"positive_{k}") for k in NUMERIC],
    field("source_url"),
    field("checked_on", sa.Date),
)
media = table(
    "vehicle_media",
    ref("vehicle_id", "vehicles", False, "CASCADE"),
    field("storage_key", unique=True),
    field("type"),
    C("type in ('hero','gallery','thumbnail','render','glb','gltf','video','audio','environment')"),
    field("mime"),
    *[field(k, sa.BigInteger, optional=True) for k in ["width", "height", "bytes"]],
    field("position", sa.Integer),
    C("width>0 and height>0 and bytes>0 and position>=0"),
    field("alt"),
    field("source"),
    field("licence"),
    field("attribution", optional=True),
    flag("available"),
    U("vehicle_id", "type", "position"),
)
options = table(
    "configuration_options",
    ref("vehicle_id", "vehicles"),
    field("group_key"),
    field("code"),
    field("target_node"),
    field("material"),
    field("delta_cents", sa.BigInteger),
    C("delta_cents>=0"),
    flag("active"),
    flag("is_default"),
    U("vehicle_id", "group_key", "code"),
    U("id", "vehicle_id", "group_key"),
    U("id", "vehicle_id"),
)
sa.Index(
    "active_default",
    options.c.vehicle_id,
    options.c.group_key,
    unique=True,
    postgresql_where=sa.text("active AND is_default"),
)
conflicts = table(
    "option_conflicts",
    ref("vehicle_id", "vehicles"),
    field("first_id", sa.UUID),
    field("second_id", sa.UUID),
    C("first_id<second_id"),
    U("first_id", "second_id"),
    *[
        F([k, "vehicle_id"], ["configuration_options.id", "configuration_options.vehicle_id"])
        for k in ["first_id", "second_id"]
    ],
)
builds = table(
    "configurations",
    ref("vehicle_id", "vehicles"),
    ref("user_id", "users"),
    field("revision", sa.Integer),
    field("total_cents", sa.BigInteger),
    field("label"),
    C("revision>0 and total_cents>=0"),
    U("id", "vehicle_id"),
    U("id", "user_id", "vehicle_id"),
)
items = table(
    "configuration_items",
    field("configuration_id", sa.UUID),
    field("vehicle_id", sa.UUID),
    field("option_id", sa.UUID),
    field("group_key"),
    field("snapshot_cents", sa.BigInteger),
    C("snapshot_cents>=0"),
    U("configuration_id", "group_key"),
    F(
        ["configuration_id", "vehicle_id"],
        ["configurations.id", "configurations.vehicle_id"],
        ondelete="CASCADE",
    ),
    F(
        ["option_id", "vehicle_id", "group_key"],
        [
            "configuration_options.id",
            "configuration_options.vehicle_id",
            "configuration_options.group_key",
        ],
    ),
)
garage = table(
    "garage_items",
    ref("user_id", "users"),
    ref("vehicle_id", "vehicles"),
    field("configuration_id", sa.UUID, optional=True),
    F(
        ["configuration_id", "user_id", "vehicle_id"],
        ["configurations.id", "configurations.user_id", "configurations.vehicle_id"],
    ),
    U("user_id", "vehicle_id", "configuration_id", postgresql_nulls_not_distinct=True),
)
dealers = table(
    "dealerships",
    field("name"),
    field("city"),
    field("timezone"),
    field("archived_at", T, optional=True),
    U("name", "city"),
)
slots = table(
    "booking_slots",
    ref("dealership_id", "dealerships"),
    ref("vehicle_id", "vehicles"),
    field("starts_at", T),
    field("ends_at", T),
    flag("enabled"),
    C("ends_at=starts_at+interval '1 hour' and mod(extract(epoch from starts_at),3600)=0"),
    U("dealership_id", "vehicle_id", "starts_at"),
    U("id", "starts_at"),
)
bookings = table(
    "bookings",
    ref("user_id", "users"),
    field("slot_id", sa.UUID),
    field("starts_at", T),
    field("request_key", sa.UUID),
    field("request_digest"),
    sa.Column(
        "reference",
        sa.Text,
        nullable=False,
        unique=True,
        server_default=sa.text("('MV-' || upper(replace(gen_random_uuid()::text,'-','')))"),
    ),
    sa.Column("status", sa.Text, nullable=False, server_default="pending"),
    C("status IN ('pending','confirmed','completed','no-show','cancelled')"),
    field("reason", optional=True),
    field("cancelled_at", T, optional=True),
    F(["slot_id", "starts_at"], ["booking_slots.id", "booking_slots.starts_at"]),
    U("user_id", "request_key"),
)
sa.Index("reservation_time", bookings.c.starts_at, bookings.c.status)
sa.Index("slot_window", slots.c.vehicle_id, slots.c.starts_at)
for index, cols in [("active_slot", ["slot_id"]), ("active_driver", ["user_id", "starts_at"])]:
    sa.Index(
        index,
        *[bookings.c[k] for k in cols],
        unique=True,
        postgresql_where=sa.text("cancelled_at IS NULL"),
    )
audit = table(
    "audit_logs",
    ref("actor_id", "users", True, "SET NULL"),
    field("action"),
    field("resource_type"),
    field("resource_id", sa.UUID, optional=True),
    field("trace_id"),
    field("redacted_changes", JSONB),
)
sa.Index("audit_lookup", audit.c.resource_type, audit.c.resource_id, audit.c.created_at)

heritage = sa.Table(
    "vehicle_heritage",
    metadata,
    sa.Column(
        "vehicle_id", sa.UUID, sa.ForeignKey("vehicles.id", ondelete="CASCADE"), primary_key=True
    ),
    field("family"),
    field("record", JSONB),
)

limits = table(
    "auth_limits", field("bucket", unique=True), field("attempts", sa.Integer), field("deadline", T)
)
sa.Index("limit_deadline", limits.c.deadline)
builds = table(
    "studio_builds",
    ref("user_id", "users", False, "CASCADE"),
    field("name"),
    field("slug"),
    field("code"),
    field("import_key", optional=True),
    C("slug in ('gt','r-sport')"),
    U("user_id", "import_key"),
)

workshop = table(
    "workshop_builds",
    ref("user_id", "users", False, "CASCADE"),
    ref("vehicle_id", "vehicles", True),
    field("studio_slug", optional=True),
    C("(vehicle_id IS NULL) <> (studio_slug IS NULL)"),
    field("name"),
    field("revision", sa.Integer),
    field("config", JSONB),
    C("char_length(name) BETWEEN 1 AND 60"),
    C("revision > 0"),
)
