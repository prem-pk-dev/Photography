-- Apply this single forward migration only after the booking foundation.
-- Default 1 preserves all existing slot behavior until an explicit capacity change.
ALTER TABLE booking_slots ADD COLUMN capacity INTEGER NOT NULL DEFAULT 1
  CHECK (typeof(capacity) = 'integer' AND capacity BETWEEN 1 AND 4);

CREATE UNIQUE INDEX idx_bookings_one_active_per_customer_slot
  ON bookings(slot_id, customer_id) WHERE status IN ('pending','confirmed');

-- SQLite serializes writes. Enforce the count inside each write, not in an API precheck.
CREATE TRIGGER booking_capacity_insert
BEFORE INSERT ON bookings
WHEN NEW.status IN ('pending','confirmed')
BEGIN
  SELECT RAISE(ABORT, 'booking_capacity_reached')
  WHERE (SELECT COUNT(*) FROM bookings WHERE slot_id = NEW.slot_id
    AND status IN ('pending','confirmed'))
    >= COALESCE((SELECT capacity FROM booking_slots WHERE id = NEW.slot_id AND status = 'available'), 0);
END;

CREATE TRIGGER booking_capacity_update
BEFORE UPDATE OF slot_id, status ON bookings
WHEN NEW.status IN ('pending','confirmed')
  AND (OLD.status NOT IN ('pending','confirmed') OR OLD.slot_id <> NEW.slot_id)
BEGIN
  SELECT RAISE(ABORT, 'booking_capacity_reached')
  WHERE (SELECT COUNT(*) FROM bookings WHERE slot_id = NEW.slot_id AND id <> OLD.id
    AND status IN ('pending','confirmed'))
    >= COALESCE((SELECT capacity FROM booking_slots WHERE id = NEW.slot_id AND status = 'available'), 0);
END;

CREATE TRIGGER booking_capacity_reduce
BEFORE UPDATE OF capacity ON booking_slots
WHEN NEW.capacity < (SELECT COUNT(*) FROM bookings WHERE slot_id = OLD.id AND status IN ('pending','confirmed'))
BEGIN
  SELECT RAISE(ABORT, 'booking_capacity_below_active_requests');
END;

-- The triggers and per-customer index replace the original single-place constraint.
DROP INDEX idx_bookings_one_active_per_slot;
