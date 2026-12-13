import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {bookingPath,studioDate,slotTimeLabel} from "../src/bookingUi.ts";

test("booking uses the studio date and displays times in IST",()=>{
  assert.equal(bookingPath,"/book/");
  assert.equal(studioDate(0,new Date("2026-12-19T18:45:00Z")),"2026-12-20");
  assert.match(slotTimeLabel("10:00","17:00","en"),/10:00 am.*5:00 pm.*IST/i);
});
test("customer availability is fetched before login and submissions require a customer",()=>{
  const src=readFileSync("src/Pages.tsx","utf8");
  const booking=src.slice(src.indexOf("function CustomerBookingPage"),src.indexOf("function AdminBookingManager"));
  assert.match(booking,/fetch\("\/api\/booking\/slots\?/);
  assert.match(booking,/fetch\("\/api\/customer\/session"/);
  assert.doesNotMatch(booking,/\/api\/ready|serviceReady|readinessChecked/);
  assert.match(booking,/if\(busy\|\|!customer\|\|!slotId/);
  assert.match(booking,/controller\.abort/);
});
