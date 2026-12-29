"""Nullable phone identifiers and ephemeral password recovery state."""

from alembic import op

revision = "mv0005"
down_revision = "mv0004"


def upgrade() -> None:
    op.execute("""ALTER TABLE users
      ADD COLUMN phone text CONSTRAINT uq_users_phone UNIQUE CHECK(phone ~ '^[+][1-9][0-9]{6,14}$'),
      ADD COLUMN otp_digest text,
      ADD COLUMN otp_sent_at timestamptz,
      ADD COLUMN otp_attempts integer NOT NULL DEFAULT 0,
      ADD COLUMN reset_digest text,
      ADD COLUMN reset_until timestamptz""")


def downgrade() -> None:
    op.execute("""ALTER TABLE users DROP COLUMN reset_until, DROP COLUMN reset_digest,
    DROP COLUMN otp_attempts, DROP COLUMN otp_sent_at, DROP COLUMN otp_digest, DROP COLUMN phone""")
