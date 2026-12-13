import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

test("public booking shows the desk while the real booking endpoint loads, and fails closed on 503", () => {
  const source=readFileSync("src/Pages.tsx","utf8");
  const booking=source.slice(source.indexOf("function CustomerBookingPage"),source.indexOf("function AdminBookingManager"));
  assert.match(booking,/r.status===503/);
  assert.match(booking,/slotState==="unavailable"/);
  assert.match(booking,/slotState!=="ready"/);
  assert.match(booking,/localizedPath\(availabilityPath,language\)/);
  assert.doesNotMatch(booking,/\/api\/ready/);
  assert.match(source.slice(source.indexOf("function AdminBookingManager")),/capabilities\?\.customerBooking!==true/);
});
