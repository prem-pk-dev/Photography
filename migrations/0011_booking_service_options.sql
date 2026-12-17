-- Preserve existing booking rows and base service tags.
ALTER TABLE booking_date_requests ADD COLUMN service_option TEXT
  CHECK (service_option IS NULL OR length(service_option) BETWEEN 2 AND 80);

-- Track exact duplicates by the option the customer actually chose.
CREATE UNIQUE INDEX idx_booking_date_requests_active_service
  ON booking_date_requests(customer_id, COALESCE(service_option, service_slug), start_date, start_time, end_date, end_time)
  WHERE status IN ('pending','confirmed');

DROP INDEX idx_booking_date_requests_active_exact;
