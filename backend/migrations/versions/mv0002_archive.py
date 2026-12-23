"""Manufacturer archive."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "mv0002"
down_revision = "mv0001"


def upgrade() -> None:
    op.create_table(
        "vehicle_heritage",
        sa.Column(
            "vehicle_id",
            sa.UUID,
            sa.ForeignKey("vehicles.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("family", sa.Text, nullable=False),
        sa.Column("record", JSONB, nullable=False),
    )


def downgrade() -> None:
    op.drop_table("vehicle_heritage")
