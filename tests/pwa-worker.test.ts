import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const worker = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
const base = "https://example.test";

function setup(network: () => Promise<Response>) {
  const listeners = new Map<string, (event: any) => void>();
  const cached: Request[] = [];
  const deleted: string[] = [];
  const cache = {
    add: async (request: Request) => { cached.push(request); },
    match: async (path: string) => {
      assert.equal(path, "/pwa/offline/");
      return new Response("Offline notice");
    },
  };
  vm.runInNewContext(worker, {
    self: { location: { origin: base }, addEventListener: (name: string, handler: any) => listeners.set(name, handler) },
    caches: {
      open: async () => cache,
      keys: async () => ["golden-films-offline-v0", "golden-films-offline-v1", "unrelated"],
      delete: async (name: string) => { deleted.push(name); },
    },
    fetch: network, Request, Response, URL,
  });

  function dispatch(kind: string, request?: { method: string; mode: string; url: string }) {
    let result: Promise<any> | undefined;
    const accept = (value: Promise<any>) => { result = value; };
    listeners.get(kind)!({ request, waitUntil: accept, respondWith: accept });
    return result;
  }
  function request(path: string, method = "GET", mode = "navigate") {
    return dispatch("fetch", { url: new URL(path, base).href, method, mode });
  }
  return { cached, deleted, dispatch, request };
}

test("PWA caches only the static notice and prunes only its own older cache versions", async () => {
  const sw = setup(async () => new Response("online"));
  await sw.dispatch("install");
  assert.deepEqual(sw.cached.map(r => [r.url, r.credentials]), [[base + "/pwa/offline/", "omit"]]);
  await sw.dispatch("activate");
  assert.deepEqual(sw.deleted, ["golden-films-offline-v0"]);
});

test("PWA bypasses live booking, accounts, admin, preview, media and unrelated traffic", async () => {
  const sw = setup(async () => { throw new Error("Must not intercept"); });
  for (const path of ["/book/", "/admin/", "/login/", "/register/", "/api/customer/session", "/api/booking/slots", "/portfolio/?preview=1", "/?asset-preview=hero", "/assets/site.js", "https://other.example/about/"]) {
    assert.equal(sw.request(path), undefined, path);
  }
  assert.equal(sw.request("/contact/", "POST"), undefined);
  assert.equal(sw.request("/portfolio/", "GET", "cors"), undefined);
});

test("PWA keeps the server's status and content online and uses the notice only on network failure", async () => {
  const unavailable = new Response("Server unavailable", { status: 503 });
  const online = setup(async () => unavailable);
  assert.equal(await online.request("/about/?lang=hi"), unavailable);
  const offline = setup(async () => { throw new Error("Offline"); });
  for (const path of ["/", "/portfolio/?category=wedding&lang=hi", "/services/", "/contact/"]) {
    assert.equal(await (await offline.request(path)).text(), "Offline notice");
  }
});
