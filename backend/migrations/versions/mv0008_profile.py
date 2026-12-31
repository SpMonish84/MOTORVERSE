"""Owner-only optional driver details and normalized portrait."""

from alembic import op

revision = "mv0008"
down_revision = "mv0007"


def upgrade() -> None:
    op.execute("ALTER TABLE users ADD COLUMN profile jsonb")


def downgrade() -> None:
    op.execute("""
    DO $$ BEGIN
      IF EXISTS (SELECT FROM users WHERE profile IS NOT NULL) THEN
        RAISE EXCEPTION 'Preserve saved profiles before rollback';
      END IF;
    END $$;
    ALTER TABLE users DROP COLUMN profile
    """)
