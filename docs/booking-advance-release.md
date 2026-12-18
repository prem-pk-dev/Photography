# Golden Films booking advance: release checklist

## Customer and owner flow

1. The customer submits a date/time request as usual; no payment is due yet.
2. The owner checks the event dates and sets the full quote and the exact advance amount in rupees in Admin Studio → Bookings, and chooses UPI, bank transfer, or both. The server validates both amounts in paise and never allows the advance to exceed the total. Use **Save for future bookings** to prefill the receiving details in later request forms. Importing the owner QR reads its UPI destination on the owner device; the base payment details, not the raw image, are saved. A per-request edit does not change the saved defaults unless the owner explicitly saves again. A sent quote and its receiving details are locked, as the customer may already have paid.
3. In **Booking status**, the signed-in customer sees the amount and only the receiving options selected by the owner. An owner can import a UPI QR from their device to read the UPI ID locally. The site generates its own amount-specific QR from the ID the owner confirms. For UPI the customer can scan from another device or open a UPI app on the same phone; for bank transfer they use their banking app.
4. The customer uploads the payment screenshot and enters the bank/app's transaction reference. Do not ask for a PIN, OTP, password or screenshot of unrelated transactions.
5. The owner accesses the proof inside the private Admin Studio and checks actual credited amount, recipient and reference in their own bank/UPI app. Only then should they verify and confirm. An upload alone is never confirmation. Any remaining balance is not collected automatically.

No real transfers, real proofs, or real customer data should be used in preview tests. This is a manual verification flow, not a payment gateway. The owner handles date conflicts, cancellations and refunds directly; do not imply that the website automatically releases or refunds money.

## Sequence

1. Confirm the owner-controlled UPI destination, payee name and bank transfer account; the owner should check the receiving account, QR/payee name, and bank account/IFSC before activation. Do not send PINs or credentials in chat or commit any live recipient values.
2. Keep payment proofs in the existing private D1 database. Do not publish files or proof URLs, and never copy live proofs to preview. Screenshots are capped per file and in aggregate; verify production D1 headroom before activation. Re-assess storage and retention before reaching the cap, not after a customer is sent a quote.
3. Keep `BOOKING_PAYMENTS_ENABLED` disabled until production readiness is verified. Enter receiving details in the owner-only quote form rather than in source or Cloudflare variables. Confirm the recipient-rendering endpoint returns only fields necessary for an authenticated customer to pay their own quote.
4. Export the production D1 database, restore into isolated SQLite, check integrity and foreign keys, rehearse the additive payment migration, and verify historical bookings and customer rows are unchanged. Apply to production only after the owner authorizes the backup/migration. Use the isolated local/preview customer and owner paths to test quote → proof → a confirmed booking before enabling collections.
5. Confirm private screenshot scope (authenticated owner, no cache), deployment health, old booking paths, and new payment status. Set `BOOKING_PAYMENTS_ENABLED=1` only after approved activation and the receiver check. Never test by creating a fake live booking.
6. Before full launch, set a receipt retention/review policy suitable for actual recordkeeping and dispute needs. For an incident, stop sending new quotes. Reconcile outstanding payments before disabling the payment feature, removing private data or rolling back schema. Never reverse a credited transfer from website status alone.

References: [Cloudflare Pages bindings](https://developers.cloudflare.com/pages/functions/bindings/), [Cloudflare D1 storage and query limits](https://developers.cloudflare.com/d1/platform/limits/), [NPCI UPI FAQ](https://www.npci.org.in/what-we-do/upi/faqs).
