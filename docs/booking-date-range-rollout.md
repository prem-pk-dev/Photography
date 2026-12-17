# Date-range booking rollout

The public form sends an start and end date/time in IST and event contact details for manual review. Customers choose their own times without pre-set slots; a request does not reserve a time, check availability, or take payment. Creating a request does not confirm it. The customer email field accepts valid email addresses, including Gmail; it is not a replacement for the separate account identity.

## Compatibility and data handling

- Apply only `migrations/0010_booking_date_requests.sql` as the next production change. This adds storage without copying, rewriting, or deleting slot bookings, accounts, or already confirmed requests.
- Keep the existing database bindings and deployment project. Verify a private backup restore in isolation before applying the additive migration. Do not run the historical migration sequence against the production database.
- Deploy the Worker/Pages Functions and built website together. Require the exact deployed commit, attached Functions and live `/api/ready` with `capabilities.bookingDateRange === true`. Preview and production should use separate databases.
- No synthetic request or contact details should be written to production. Test submitting, admin approval, and customer status in an isolated database. In production check routes and readiness read-only.
- To roll back the deployment, leave the additive table and its data intact. The old deployment won't display new date-range requests; use a forward fix if customers have already submitted any. Never drop the new table as a rollback step.
