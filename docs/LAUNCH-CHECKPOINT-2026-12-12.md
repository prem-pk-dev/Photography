# Golden Films launch checkpoint — 2026-12-12

## Verified without production writes

- Cloudflare Pages Production uses the existing Pages Functions bridge. Production and Preview are configured with separate D1 bindings.
- Production health and core readiness returned HTTP 200. The public readiness response reported `legacy-compatible` and `customerBooking: false`; those are different from an authenticated booking test.
- Existing admin authentication, CMS, revisions, and media workflow were retained. Previously recorded Preview Admin/CMS checks are not a claim of a fresh Production admin sign-in.
- Public availability links now go to the WhatsApp enquiry flow. It prepares a message; it does not send it or confirm a booking. Portfolio category URLs open filtered galleries and clearly label sample work.
- Admin booking status now reports pending schema without making the unavailable booking queries. Blocking/unblocking uses the authenticated route, and conditional writes prevent blocked slots from receiving new requests.

## Reproduce the checks at zero cost

Run `npm test`, `npm run build`, and `python3 scripts/rehearse-booking-migration.py` from the repository root. The last command is an in-memory SQLite fixture only: it compares the original schema and synthetic data before/after the exact booking SQL and checks repeated application, indexes and integrity. It cannot run against real data and does not establish D1 backup/restore readiness.

## Booking still needs a separate release

Do not apply baseline migrations to Production. Obtain approval for a maintenance window before exporting real D1 data; Cloudflare exports can temporarily block DB traffic. Keep the export private and verify its integrity. Restore it into a separate authorized disposable D1 database and rehearse the exact additive migration. Confirm requirements and data retention, then verify the isolated owner creates a test slot, the synthetic customer requests it, and the owner confirms or rejects it. Use no real customer details in the test. Only after those checks and explicit approval apply the exact reviewed change to Production. The owner should supply real availability and confirm official contact details and any media approved for publication.

No paid service, R2, live payment, new public admin registration, or automatic customer message is required for this phase.
