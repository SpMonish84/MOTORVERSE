"""Private named catalogue builds. No changes to vehicle or concept records."""

from alembic import op

revision = "mv0006"
down_revision = "mv0005"


def upgrade() -> None:
    op.execute("""
    CREATE TABLE workshop_builds (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        vehicle_id uuid NOT NULL REFERENCES vehicles(id) ON DELETE RESTRICT,
        name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
        revision integer NOT NULL CHECK (revision > 0),
        config jsonb NOT NULL
    );
    CREATE INDEX ix_workshop_builds_user_id ON workshop_builds(user_id);
    CREATE INDEX ix_workshop_builds_vehicle_id ON workshop_builds(vehicle_id)
    """)


def downgrade() -> None:
    op.drop_table("workshop_builds")
