import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {bookingPath,bookingDateTimeRangeLabel,bookingRangeLabel,studioDate,slotDateLabel,slotTimeLabel} from "../src/bookingUi.ts";

test("booking uses studio dates and keeps old booking times in IST",()=>{
  assert.equal(bookingPath,"/book/");
  assert.equal(studioDate(0,new Date("2026-12-19T18:45:00Z")),"2026-12-20");
  assert.match(slotTimeLabel("10:00","17:00","en"),/10:00 am.*5:00 pm.*IST/i);
  for (const language of ["en","hi"] as const) {
    const first=slotDateLabel("2026-12-20",language);
    const last=slotDateLabel("2026-12-22",language);
    assert.equal(bookingRangeLabel("2026-12-20","2026-12-20",language),first);
    assert.equal(bookingRangeLabel("2026-12-20","2026-12-22",language),first+" – "+last);
  }
});
test("date/time labels show the chosen endpoints and a single IST suffix",()=>{
  const single=bookingDateTimeRangeLabel("2026-12-15","10:00","2026-12-15","14:00","en");
  assert.match(single,/15 Dec,? 2026.*10:00 am.*2:00 pm.*IST$/i);
  const multi=bookingDateTimeRangeLabel("2026-12-15","10:00","2026-12-20","09:00","en");
  assert.match(multi,/15 Dec,? 2026.*10:00 am.*20 Dec,? 2026.*9:00 am.*IST$/i);
  assert.equal(multi.match(/IST/g)?.length,1);
});
test("customer booking sends only the date/time range and contact details after sign-in",()=>{
  const src=readFileSync("src/Pages.tsx","utf8");
  const booking=src.slice(src.indexOf("function CustomerBookingPage"),src.indexOf("function AdminBookingManager"));
  assert.match(booking,/fetch\("\/api\/ready",/);
  assert.match(booking,/capabilities\?\.bookingDateRange===true/);
  assert.match(booking,/fetch\("\/api\/customer\/session"/);
  assert.doesNotMatch(booking,/\/api\/booking\/slots|slotId|type="radio"/);
  assert.match(booking,/if\(!customer\)\{/);
  assert.match(booking,/JSON\.stringify\(\{startDate,endDate:finishDate,startTime,endTime,serviceSlug:service,address:/);
  assert.match(booking,/duration==="one" \? startDate : endDate/);
  assert.match(booking,/duration==="multiple"&&<label/);
  assert.match(booking,/One day","एक दिन/);
  assert.match(booking,/Multiple days","कई दिन/);
  assert.match(booking,/Not confirmed yet/);
  for(const field of ["startDate","endDate","startTime","endTime","address","contactPhone","contactEmail"]) {
    assert.ok(booking.includes('name="'+field+'"'));
  }
});
