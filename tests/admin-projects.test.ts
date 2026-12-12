import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/index.ts";

function mockDb() {
  return {
    prepare(_query: string) {
      return {
        bind(..._args: unknown[]) { return this; },
        async first<T>() { return null as T | null; },
        async run() { return { success: true, meta: { changes: 0 } }; },
        async all<T>() { return { success: true, results: [] as T[] }; }
      };
    }
  };
}

test("admin project list requires a verified session", async () => {
  const response = await worker.fetch(new Request("https://example.test/api/admin/projects"), { DB: mockDb() });
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "unauthorized" });
});

test("admin project save requires a verified session", async () => {
  const response = await worker.fetch(new Request("https://example.test/api/admin/projects/save", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ slug: "sample-project", categorySlug: "wedding-photography", titleEn: "Sample", titleHi: "नमूना" })
  }), { DB: mockDb() });
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "unauthorized" });
});

test("external media URL management requires a verified session", async () => {
  const response = await worker.fetch(new Request("https://example.test/api/admin/projects/media", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ projectId: "project-1", mediaType: "image", previewUrl: "https://images.example.test/photo.jpg" })
  }), { DB: mockDb() });
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "unauthorized" });
});

test("media replacement and hiding require a verified session", async () => {
  for (const path of ["/api/admin/projects/media/replace", "/api/admin/projects/media/hide"]) {
    const response = await worker.fetch(new Request("https://example.test" + path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: "media-1", previewUrl: "https://images.example.test/new.jpg" })
    }), { DB: mockDb() });
    assert.equal(response.status, 401, path);
    assert.deepEqual(await response.json(), { error: "unauthorized" }, path);
  }
});

test("R2 upload route requires an admin session before checking storage configuration", async () => {
  const response = await worker.fetch(new Request("https://example.test/api/admin/projects/media/upload", {
    method: "POST",
    headers: { "content-type": "multipart/form-data; boundary=invalid" },
    body: "--invalid--"
  }), { DB: mockDb() });
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "unauthorized" });
});

test("public media route fails closed when R2 is not configured", async () => {
  const response = await worker.fetch(new Request("https://example.test/api/media/projects/00000000-0000-0000-0000-000000000000/00000000-0000-0000-0000-000000000001.jpg"), { DB: mockDb() });
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: "media_storage_not_configured" });
});

test("an owner can save a draft with no cover, but publishing requires a safe cover", async () => {
  let fields:unknown[]=[];
  const DB={
    prepare(sql:string){
      return {
        bind(...args:unknown[]){if(sql.startsWith("INSERT INTO projects"))fields=args;return this;},
        async first<T>(){
          if(sql.includes("FROM admin_sessions"))return {id:"fixture",role:"owner",email:"owner@example.test"} as T;
          if(sql.includes("FROM categories"))return {slug:"wedding-photography"} as T;
          if(sql.startsWith("INSERT INTO projects"))return {id:"project-draft"} as T;
          return null;
        },
        async all<T>(){
          return {success:true,results:(sql.includes("table_info(projects)")?[{name:"cover_image_url"},{name:"status"}]:[]) as T[]};
        },
        async run(){return {success:true,meta:{changes:1}};},
      };
    }
  };
  const save=(status:string,coverImageUrl:string)=>worker.fetch(new Request("https://example.test/api/admin/projects/save",{
    method:"POST",headers:{"content-type":"application/json",cookie:"__Host-gf_admin=owner-test"},
    body:JSON.stringify({slug:"sample-project",categorySlug:"wedding-photography",titleEn:"Example",titleHi:"नमूना",status,coverImageUrl}),
  }),{DB});
  const draft=await save("draft","");
  assert.equal(draft.status,200);
  assert.deepEqual((await draft.json()).status,"draft");
  assert.ok(fields.includes("")&&fields.includes("draft"));
  assert.equal((await save("published","")).status,400);
  assert.equal((await save("draft","http://invalid.example/img.jpg")).status,400);
});
