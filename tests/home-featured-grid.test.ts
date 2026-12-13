import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("featured portfolio frames share their sizing rule at each breakpoint", () => {
  const css = readFileSync("src/edition.css", "utf8");
  assert.match(css, /#featured \.featured-grid \{ grid-template-columns: repeat\(3, minmax\(0,1fr\)\)/);
  assert.match(css, /#featured \.project-card \{ grid-column: auto;/);
  assert.match(css, /#featured \.project-card \.project-image \{ aspect-ratio: 4\/5;/);
  assert.match(css, /#featured \.project-card \.project-image \{ aspect-ratio: 4\/3;/);
  assert.doesNotMatch(css, /(?:#featured[^{}\n]*\.project-card:first-child|\.featured-grid:has\()/);
});
