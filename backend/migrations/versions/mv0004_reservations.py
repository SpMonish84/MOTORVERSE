"""Booking lifecycle and public references."""

from alembic import op

revision = "mv0004"
down_revision = "mv0003"


def upgrade() -> None:
    op.execute("""ALTER TABLE bookings
 ADD COLUMN reference text NOT NULL DEFAULT ('MV-' || upper(replace(gen_random_uuid()::text,'-',''))) CONSTRAINT uq_bookings_reference UNIQUE,
 ADD COLUMN status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','confirmed','completed','no-show','cancelled')),
 ADD COLUMN reason text""")
    op.execute("DROP TRIGGER reservation_guard ON bookings")
    op.execute(
        "UPDATE bookings SET status=CASE WHEN cancelled_at IS NULL THEN 'confirmed' ELSE 'cancelled' END"
    )
    op.execute(
        "CREATE TRIGGER reservation_guard BEFORE INSERT OR UPDATE OF slot_id, starts_at, cancelled_at ON bookings FOR EACH ROW EXECUTE FUNCTION validate_reservation()"
    )
    op.create_index("reservation_time", "bookings", ["starts_at", "status"])
    op.create_index("slot_window", "booking_slots", ["vehicle_id", "starts_at"])
    op.execute("""CREATE OR REPLACE FUNCTION booking_state() RETURNS trigger LANGUAGE plpgsql AS $$
 BEGIN
 IF NEW.cancelled_at IS NOT NULL THEN NEW.status='cancelled'; END IF;
 IF (NEW.status='cancelled') <> (NEW.cancelled_at IS NOT NULL) THEN RAISE EXCEPTION 'Invalid cancellation' USING ERRCODE='23514'; END IF;
 RETURN NEW;
 END $$""")
    op.execute(
        "CREATE TRIGGER booking_state BEFORE INSERT OR UPDATE ON bookings FOR EACH ROW EXECUTE FUNCTION booking_state()"
    )


def downgrade() -> None:
    op.execute("DROP TRIGGER reservation_guard ON bookings")
    op.execute(
        "CREATE TRIGGER reservation_guard BEFORE INSERT OR UPDATE ON bookings FOR EACH ROW EXECUTE FUNCTION validate_reservation()"
    )
    op.execute("DROP TRIGGER booking_state ON bookings")
    op.execute("DROP FUNCTION booking_state()")
    op.drop_index("slot_window", table_name="booking_slots")
    op.drop_index("reservation_time", table_name="bookings")
    op.execute("ALTER TABLE bookings DROP COLUMN reference,DROP COLUMN status,DROP COLUMN reason")
