import { readFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import assert from "node:assert/strict";

async function measure(route) {
  const html = await readFile("dist/" + route + "index.html", "utf8");
  const refs = [...new Set([...html.matchAll(/(?:href|src)="(\/assets\/[^"]+\.(?:css|js))"/g)].map(x=>x[1]))];
  const size = {css:0,js:0};
  for (const ref of refs) size[ref.endsWith(".css") ? "css" : "js"] += gzipSync(await readFile("dist" + ref)).length;
  assert.ok(size.css > 0 && size.js > 0,"expected compiled CSS and JS");
  return {refs,size};
}
const [site,lab] = await Promise.all([measure(""),measure("design-lab/")]);
assert.ok(site.size.css < 22 * 1024,"site CSS budget exceeded (22 KiB gzip)");
assert.ok(lab.size.css < 5 * 1024 && lab.size.js < 3 * 1024,"Design Lab CSS/JS budget exceeded");
assert.ok(!lab.refs.some(file=>file.endsWith(".js") && site.refs.includes(file)),"Design Lab must not load the product JavaScript");
console.log("Compressed CSS: site " + site.size.css + " B; Design Lab " + lab.size.css + " B. Design Lab JS " + lab.size.js + " B.");
