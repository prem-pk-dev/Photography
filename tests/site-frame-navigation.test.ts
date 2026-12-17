import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";

const pages = readFileSync("src/Pages.tsx","utf8");
const home = readFileSync("src/App.tsx","utf8");
const chrome = readFileSync("src/PublicChrome.tsx","utf8");

test("the public homepage and inner pages share one header and footer", () => {
  for (const source of [home,pages]) {
    assert.match(source, /<PublicHeader language={language}/);
    assert.match(source, /<PublicFooter language={language}/);
  }
  assert.match(pages,/className="admin-topbar"/);
});
test("shared mobile navigation is labeled and closes on route selection or Escape", () => {
  assert.match(chrome,/aria-expanded={open}/);
  assert.match(chrome,/aria-controls="studio-navigation"/);
  assert.match(chrome,/id="studio-navigation"/);
  assert.match(chrome,/onClick={\(\)=>setOpen\(false\)}/);
  assert.match(chrome,/e.key==="Escape"/);
  assert.match(chrome,/aria-label={hi\?"मुख्य नेविगेशन":"Main navigation"}/);
});
test("public navigation routes to real booking, with an enquiry alternative on booking", () => {
  assert.match(chrome,/booking\?availabilityPath:bookingPath/);
  assert.match(chrome,/"Request dates"/);
});
