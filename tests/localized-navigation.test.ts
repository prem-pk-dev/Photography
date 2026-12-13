import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { availabilityPath, categoryMatches, localizedPath, portfolioCategoryPath } from "../src/publicRoutes.ts";

const pages = readFileSync("src/Pages.tsx", "utf8");

test("localizedPath preserves query parameters and adds or removes the selected language", () => {
  assert.equal(localizedPath(availabilityPath, "hi"), "/contact/?lang=hi#enquiry");
  assert.equal(localizedPath("/portfolio/?category=wedding&lang=hi#portfolio-projects", "en"), "/portfolio/?category=wedding#portfolio-projects");
  assert.equal(portfolioCategoryPath("pre-wedding", "hi"), "/portfolio/?category=pre-wedding&lang=hi#portfolio-projects");
  assert.equal(categoryMatches("wedding", "wedding-photography"), true);
  assert.equal(categoryMatches("wedding", "portrait"), false);
  assert.equal(categoryMatches("constructor", "undefined"), false);
});

test("public navigation keeps Hindi selected across home, portfolio, contact and services", () => {
  const chrome = readFileSync("src/PublicChrome.tsx", "utf8");
  assert.match(chrome, /href={localizedPath\("\/",language\)}/);
  assert.match(chrome, /href={localizedPath\(href,language\)}/);
  assert.match(pages, /href={localizedPath\("\/portfolio", language\)}/);
  assert.match(pages, /href={localizedPath\("\/contact", language\)}/);
  assert.match(pages, /href={localizedPath\("\/services", language\)}/);
  assert.match(pages, /localizedPath\("\/contact\?service=" \+ encodeURIComponent\(title\), language\)/);
});
