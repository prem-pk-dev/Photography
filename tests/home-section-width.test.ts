import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("the homepage hero shares the section wrapper and doesn't override its width", () => {
  const read = (file: string) => readFileSync("src/" + file, "utf8");
  assert.match(read("App.tsx"), /<section className="hero section-wrap" id="home"/);
  assert.match(read("App.tsx"), /<section className="featured-section section-wrap" id="featured"/);
  for (const file of ["styles.css", "edition.css", "public-studio.css", "studio-theme.css"]) {
    assert.doesNotMatch(read(file), /\.hero\.section-wrap\s*\{[^}]*[;{]\s*(?:min-|max-)?width\s*:/);
  }
});
