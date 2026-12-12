import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/index.ts";

test("available booking slots exclude dates before today", async () => {
  let executedSql = "";
  const DB = {
    prepare(query: string) {
      executedSql = query;
      return {
        bind(..._values: unknown[]) { return this; },
        async all<T>() { return { success: true, results: [] as T[] }; },
      };
    },
  };
  const response = await worker.fetch(
    new Request("https://example.test/api/booking/slots?service=wedding-photography&from=2026-01-01&to=2026-12-31"),
    { DB },
  );
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { slots: [] });
  assert.match(executedSql, /s\.slot_date\s*>=\s*date\('now'\)/);
});

test("admin slot status dispatches to the existing authenticated handler", async () => {
  let update = "";
  let changes = 1;
  const DB = {
    prepare(query: string) {
      return {
        bind(..._values: unknown[]) { return this; },
        async first<T>() {
          return (query.includes("JOIN admin_users") ? {id:"owner",email:"owner@example.test",role:"owner"} : {id:"test-slot"}) as T;
        },
        async run() {
          update = query;
          return {success:true, meta:{changes}};
        },
        async all<T>() { return {success:true, results:[] as T[]}; },
      };
    },
  };
  const call = async (cookie = "") => worker.fetch(new Request("https://example.test/api/admin/slots/status", {
    method: "POST", headers: {cookie, "content-type": "application/json", origin: "https://example.test"},
    body: JSON.stringify({id:"test-slot",status:"blocked"}),
  }), {DB});
  assert.equal((await call()).status, 401);
  assert.equal(update, "");
  assert.equal((await call("__Host-gf_admin=synthetic-test-session")).status, 200);
  assert.match(update, /NOT EXISTS.*pending.*confirmed/);
  changes = 0;
  const conflict = await call("__Host-gf_admin=synthetic-test-session");
  assert.equal(conflict.status, 409);
  assert.deepEqual(await conflict.json(), {error:"slot_has_active_booking"});
});
