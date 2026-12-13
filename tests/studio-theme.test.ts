import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("Gold primary actions share one palette with no page-specific color overrides", () => {
  const read = (file: string) => readFileSync("src/" + file, "utf8");
  const theme = read("studio-theme.css");
  assert.match(theme, /\.site-shell :is\(\.button-gold,\.service-offer-link\),[^}]*background:var\(--gold-bright\); color:var\(--studio-ink\)/);
  for (const file of ["styles.css", "edition.css", "public-studio.css", "admin-studio.css"]) {
    assert.doesNotMatch(read(file), /\.button-gold[^{}]*\{[^{}]*(?:background|color):/);
  }
  assert.match(read("main.tsx"), /import "\.\/admin-studio\.css";\s+import "\.\/studio-theme\.css";/);
  assert.match(read("admin-studio.css"), /--admin-canvas:var\(--studio-deep\)/);
  assert.match(read("public-studio.css"), /\.studio-header\s*\{[^}]*background:var\(--studio-deep\)/);
});
