-- Additive change: date-range requests are separate from legacy slot bookings.
-- Applies to D1 with the customer booking foundation already installed.
CREATE TABLE IF NOT EXISTS booking_date_requests (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customer_accounts(id) ON DELETE RESTRICT,
  service_slug TEXT NOT NULL CHECK (service_slug IN ('photography', 'videography', 'photo-editing', 'video-editing')),
  start_date TEXT NOT NULL CHECK (start_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  end_date TEXT NOT NULL CHECK (end_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]' AND end_date >= start_date),
  start_time TEXT NOT NULL CHECK (start_time GLOB '[0-2][0-9]:[0-5][0-9]' AND start_time < '24:00'),
  end_time TEXT NOT NULL CHECK (end_time GLOB '[0-2][0-9]:[0-5][0-9]' AND end_time < '24:00'),
  address TEXT NOT NULL CHECK (length(trim(address)) BETWEEN 5 AND 500),
  contact_phone TEXT NOT NULL CHECK (length(contact_phone) BETWEEN 7 AND 30),
  contact_email TEXT NOT NULL CHECK (length(contact_email) BETWEEN 3 AND 254),
  customer_note TEXT NOT NULL DEFAULT '',
  admin_note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'rejected', 'cancelled', 'completed')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  reviewed_at TEXT,
  reviewed_by TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  CHECK (start_date < end_date OR start_time < end_time)
);
CREATE INDEX IF NOT EXISTS idx_booking_date_requests_customer_created
  ON booking_date_requests(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_booking_date_requests_status_created
  ON booking_date_requests(status, created_at DESC);
-- The same customer may not accidentally send an identical active request twice.
-- Overlapping or adjacent ranges, including requests from other customers, stay legal.
CREATE UNIQUE INDEX IF NOT EXISTS idx_booking_date_requests_active_exact
  ON booking_date_requests(customer_id, service_slug, start_date, start_time, end_date, end_time)
  WHERE status IN ('pending','confirmed');
