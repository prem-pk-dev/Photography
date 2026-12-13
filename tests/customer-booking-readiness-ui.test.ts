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

test("empty booking availability links to the existing enquiry form with the selected service", () => {
  const source = readFileSync("src/Pages.tsx", "utf8");
  const empty = source.slice(source.indexOf('slotState==="ready"&&slots.length===0'), source.indexOf('slotState==="ready"&&slots.length>0'));
  assert.ok(empty.includes('localizedPath("/contact/?service="+service+"#enquiry",language)'));
  assert.match(empty, /Ask the studio about a date/);
  assert.match(empty, /तारीख के बारे में स्टूडियो से पूछें/);
});
