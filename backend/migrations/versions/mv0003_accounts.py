"""Account throttling and versioned Studio builds."""

from alembic import op

revision = "mv0003"
down_revision = "mv0002"


def upgrade() -> None:
    op.execute("""CREATE TABLE auth_limits (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(), bucket text CONSTRAINT uq_auth_limits_bucket UNIQUE NOT NULL,
      attempts integer NOT NULL, deadline timestamptz NOT NULL)""")
    op.create_index("limit_deadline", "auth_limits", ["deadline"])
    op.execute("""CREATE TABLE studio_builds (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name text NOT NULL, slug text NOT NULL CHECK(slug in ('gt','r-sport')), code text NOT NULL,
      import_key text, CONSTRAINT uq_studio_builds_user_id_import_key UNIQUE(user_id,import_key))""")
    op.create_index("ix_studio_builds_user_id", "studio_builds", ["user_id"])


def downgrade() -> None:
    op.drop_table("studio_builds")
    op.drop_table("auth_limits")
