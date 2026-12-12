import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const pages = readFileSync("src/Pages.tsx", "utf8");
const siteFrame = pages.slice(pages.indexOf("function SiteFrame"), pages.indexOf("function AdminLoginPage"));

test("secondary pages expose an accessible mobile navigation toggle", () => {
  assert.match(siteFrame, /className="mobile-menu-toggle"/);
  assert.match(siteFrame, /aria-expanded={menuOpen}/);
  assert.match(siteFrame, /aria-controls="site-navigation"/);
  assert.ok(siteFrame.includes('menuOpen ? "is-open" : ""'));
});

test("secondary page navigation closes after a route is selected", () => {
  assert.ok(siteFrame.includes("onClick={() => setMenuOpen(false)}"));
});


test("public navigation routes to real booking, with an enquiry fallback", () => {
  assert.match(siteFrame, /bookingPath : availabilityPath/);
  assert.match(siteFrame, /"Check dates"/);
});


test("navigation landmark label follows the selected language", () => {
  assert.match(siteFrame, /aria-label={language === "hi" \? "मुख्य नेविगेशन" : "Main navigation"}/);
});
