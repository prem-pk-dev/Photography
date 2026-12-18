-- Additive: existing requests do not need a deposit unless an owner sets a quote.
ALTER TABLE booking_date_requests ADD COLUMN requires_deposit INTEGER NOT NULL DEFAULT 0 CHECK (requires_deposit IN (0,1));

-- Private reusable defaults. Quotes copy their own recipient snapshot;
-- updating this table cannot change an existing quote.
CREATE TABLE IF NOT EXISTS booking_payment_profiles (
  admin_user_id TEXT PRIMARY KEY NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  payee_name TEXT NOT NULL CHECK (length(trim(payee_name)) BETWEEN 1 AND 100),
  upi_id TEXT,
  bank_name TEXT,
  account_number TEXT,
  ifsc TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK ((bank_name IS NULL AND account_number IS NULL AND ifsc IS NULL)
    OR (bank_name IS NOT NULL AND account_number IS NOT NULL AND ifsc IS NOT NULL)),
  CHECK (upi_id IS NOT NULL OR bank_name IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS booking_deposit_payments (
  booking_id TEXT PRIMARY KEY REFERENCES booking_date_requests(id) ON DELETE RESTRICT,
  total_paise INTEGER NOT NULL CHECK (typeof(total_paise) = 'integer' AND total_paise BETWEEN 1 AND 1000000000),
  deposit_paise INTEGER NOT NULL CHECK (typeof(deposit_paise) = 'integer' AND deposit_paise BETWEEN 1 AND total_paise),
  payee_name TEXT NOT NULL CHECK (length(trim(payee_name)) BETWEEN 1 AND 100),
  upi_id TEXT,
  bank_name TEXT,
  account_number TEXT,
  ifsc TEXT,
  status TEXT NOT NULL DEFAULT 'awaiting_payment' CHECK (status IN ('awaiting_payment','proof_submitted','verified')),
  quote_version TEXT NOT NULL,
  method TEXT CHECK (method IN ('upi','bank')),
  reference TEXT,
  proof_key TEXT UNIQUE,
  proof_type TEXT CHECK (proof_type IN ('image/png','image/jpeg','image/webp')),
  proof_image BLOB CHECK (proof_image IS NULL OR (typeof(proof_image)='blob' AND length(proof_image) BETWEEN 3 AND 524288)),
  verification_id TEXT,
  quoted_by TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  verified_by TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  verified_at TEXT,
  CHECK (
    (status = 'awaiting_payment' AND method IS NULL AND reference IS NULL AND proof_key IS NULL AND proof_type IS NULL AND proof_image IS NULL)
    OR (status IN ('proof_submitted','verified') AND method IS NOT NULL AND reference IS NOT NULL AND proof_key IS NOT NULL AND proof_type IS NOT NULL AND proof_image IS NOT NULL)
  ),
  CHECK ((bank_name IS NULL AND account_number IS NULL AND ifsc IS NULL)
    OR (bank_name IS NOT NULL AND account_number IS NOT NULL AND ifsc IS NOT NULL)),
  CHECK (upi_id IS NOT NULL OR bank_name IS NOT NULL),
  CHECK (method IS NULL OR (method='upi' AND upi_id IS NOT NULL) OR (method='bank' AND bank_name IS NOT NULL)),
  CHECK ((status = 'verified') = (verification_id IS NOT NULL))
);

-- Use a normalized reference; the same actual transaction cannot verify two bookings.
CREATE UNIQUE INDEX IF NOT EXISTS idx_booking_deposit_reference
  ON booking_deposit_payments(reference) WHERE reference IS NOT NULL;

CREATE TRIGGER IF NOT EXISTS prevent_unverified_booking_deposit
BEFORE UPDATE OF status ON booking_date_requests
WHEN NEW.status='confirmed' AND OLD.status <> 'confirmed'
  AND (OLD.requires_deposit=1 OR EXISTS (SELECT 1 FROM booking_deposit_payments p WHERE p.booking_id=OLD.id))
  AND NOT EXISTS (SELECT 1 FROM booking_deposit_payments p WHERE p.booking_id=OLD.id AND p.status='verified')
BEGIN
  SELECT RAISE(ABORT,'booking_deposit_not_verified');
END;

-- A historical, otherwise ordinary request is only marked after its owner
-- explicitly sends a quote. Keep the customer and admin list hints accurate.
CREATE TRIGGER IF NOT EXISTS mark_booking_deposit_quoted
AFTER INSERT ON booking_deposit_payments
BEGIN
  UPDATE booking_date_requests SET requires_deposit=1 WHERE id=NEW.booking_id;
END;


-- Each open quote reserves the full permitted upload size until verification;
-- verified/closed bookings keep any actual stored proof bytes without expiry.
-- These checks run in the same statement and transaction as the write.
CREATE TRIGGER IF NOT EXISTS reserve_booking_proof_capacity
BEFORE INSERT ON booking_deposit_payments
WHEN NOT EXISTS (SELECT 1 FROM booking_deposit_payments WHERE booking_id=NEW.booking_id)
  AND (SELECT COALESCE(SUM(CASE
    WHEN b.status='pending' AND p.status IN ('awaiting_payment','proof_submitted') THEN 524288
    ELSE COALESCE(length(p.proof_image),0) END),0)
  FROM booking_deposit_payments p JOIN booking_date_requests b ON b.id=p.booking_id) + 524288 > 33554432
BEGIN
  SELECT RAISE(ABORT,'payment_proof_storage_full');
END;

CREATE TRIGGER IF NOT EXISTS cap_booking_proof_storage
BEFORE UPDATE OF proof_image ON booking_deposit_payments
WHEN NEW.proof_image IS NOT NULL AND (
  (SELECT COALESCE(SUM(length(proof_image)),0) FROM booking_deposit_payments WHERE booking_id <> OLD.booking_id)
  + length(NEW.proof_image) > 33554432
)
BEGIN
  SELECT RAISE(ABORT,'payment_proof_storage_full');
END;
