import { readFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import assert from "node:assert/strict";

const html = await readFile("dist/index.html", "utf8");
const css = [...new Set([...html.matchAll(/href="(\/assets\/[^"]+\.css)"/g)].map(match => match[1]))];
assert.ok(css.length > 0, "expected compiled site CSS");
const size = (await Promise.all(css.map(async file => gzipSync(await readFile("dist" + file)).length)))
  .reduce((total, bytes) => total + bytes, 0);
assert.ok(size < 22 * 1024, "site CSS budget exceeded (22 KiB gzip)");
console.log("Compressed site CSS: " + size + " B.");
