import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const source=readFileSync("src/Pages.tsx","utf8");
const booking=source.slice(source.indexOf("function CustomerBookingPage"),source.indexOf("function AdminBookingManager"));
test("booking desk renders independently and submission requires date/time booking readiness", () => {
  assert.match(booking,/return <SiteFrame/);
  assert.match(booking,/fetch\("\/api\/ready"/);
  assert.match(booking,/capabilities\?\.bookingDateRange===true/);
  assert.match(booking,/bookingState!=="ready"/);
  assert.doesNotMatch(booking,/\/api\/booking\/slots/);
});

test("unavailable requests show localized enquiry and retry without an invented slot list", () => {
  assert.match(booking,/bookingState==="unavailable"/);
  assert.match(booking,/localizedPath\(availabilityPath,language\)/);
  assert.match(booking,/setReadinessVersion\(n=>n\+1\)/);
  assert.match(booking,/Golden Films से संपर्क करें/);
});
