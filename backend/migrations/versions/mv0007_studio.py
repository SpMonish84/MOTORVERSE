"""Separate Studio-only builds from catalogue vehicle builds."""

from alembic import op

revision = "mv0007"
down_revision = "mv0006"


def upgrade() -> None:
    op.execute("""
    ALTER TABLE workshop_builds
        ALTER COLUMN vehicle_id DROP NOT NULL,
        ADD COLUMN studio_slug text,
        ADD CONSTRAINT workshop_identity CHECK ((vehicle_id IS NULL) <> (studio_slug IS NULL))
    """)


def downgrade() -> None:
    # Fail without data loss if standalone builds still exist.
    op.execute("""
    ALTER TABLE workshop_builds
        DROP CONSTRAINT workshop_identity,
        ALTER COLUMN vehicle_id SET NOT NULL,
        DROP COLUMN studio_slug
    """)
