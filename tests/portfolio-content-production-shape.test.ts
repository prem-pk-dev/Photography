import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { pbkdf2Sync, randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import worker from "../worker/index.ts";

test("portfolio CMS and per-slot visual drafts publish independently on the legacy schema", async () => {
  const db = new DatabaseSync(":memory:", { enableForeignKeyConstraints: false, allowExtension: false });
  for (const n of ["0001_initial_schema.sql", "0002_enquiry_rate_limits.sql", "0003_admin_auth_foundation.sql",
    "0004_site_content_cms.sql", "0005_admin_roles.sql", "0006_worker_schema_compat.sql"]) {
    db.exec(readFileSync("migrations/" + n, "utf8"));
  }
  db.exec("PRAGMA foreign_keys=ON");
  const DB = {
    prepare(sql: string) {
      let args: string[] = [];
      const st = db.prepare(sql);
      return {
        bind(...value: string[]) { args = value; return this; },
        async first() { return st.get(...args) ?? null; },
        async all() { return { success: true, results: st.all(...args) }; },
        async run() { return { success: true, meta: { changes: Number(st.run(...args).changes) } }; },
      };
    },
    async batch(stmts: Array<{run:()=>Promise<unknown>}>) {
      db.exec("BEGIN");
      const out = [];
      try { for (const s of stmts) out.push(await s.run()); db.exec("COMMIT"); return out; }
      catch(e) { db.exec("ROLLBACK"); throw e; }
    }
  };
  const origin = "https://golden-films-rehearsal.example.test";
  const send = async (path: string, status: number, body?: unknown, cookie?: string) => {
    const r = await worker.fetch(new Request(origin + path, {
      method: body ? "POST" : "GET",
      headers: { origin, "content-type": "application/json", "cf-connecting-ip": "192.0.2.147", ...(cookie ? {cookie} : {}) },
      ...(body ? {body: JSON.stringify(body)} : {})
    }), { DB });
    const data = await r.json();
    assert.equal(r.status, status, path + " " + JSON.stringify(data));
    return { data, cookie: r.headers.get("set-cookie")?.split(";")[0] };
  };
  const salt = randomBytes(16);
  const password = randomBytes(25).toString("base64url");
  const email = "portfolio-fixture@example.test";
  db.prepare("INSERT INTO admin_users(id,email,password_hash,password_salt,role,is_active) VALUES ('p-owner',?,?,?,'owner',1)")
    .run(email, pbkdf2Sync(password, salt, 100000, 32, "sha256").toString("base64url"), salt.toString("base64url"));
  const { cookie } = await send("/api/admin/login", 200, {email,password});
  assert.ok(cookie);
  assert.deepEqual((await send("/api/content?page=portfolio", 200)).data.content, {});
  assert.deepEqual((await send("/api/admin/content", 200, undefined, cookie)).data.pages, []);
  assert.deepEqual((await send("/api/admin/content/revisions?page=portfolio", 200, undefined, cookie)).data.revisions, []);
  db.exec(readFileSync("migrations/0008_portfolio_content_settings.sql", "utf8"));
  const home = {heroTitleEn:"Keep this homepage"};
  await send("/api/admin/content/save", 200, {page:"home",content:home}, cookie);
  await send("/api/admin/content/publish", 200, {page:"home"}, cookie);
  const cover = "https://raw.githubusercontent.com/prem-pk-dev/PHOTOGRAPHY-MEDIA/" + "a".repeat(40) + "/site-assets/hero/cover.jpg";
  const first = {titleEn:"First cover", pageCoverUrl:cover, pageCoverAltEn:"Studio cover"};
  const edited = {...first, titleEn:"New headline in draft"};
  await send("/api/admin/content/save", 200, {page:"portfolio",content:first}, cookie);
  assert.deepEqual((await send("/api/content?page=portfolio", 200)).data.content, {});
  assert.deepEqual((await send("/api/admin/content/preview?page=portfolio", 200, undefined, cookie)).data.content, first);
  const rev = (await send("/api/admin/content/revisions?page=portfolio", 200, undefined, cookie)).data.revisions[0].id;
  await send("/api/admin/content/publish", 200, {page:"portfolio"}, cookie);
  await send("/api/admin/content/save", 200, {page:"portfolio",content:edited}, cookie);
  assert.deepEqual((await send("/api/content?page=portfolio", 200)).data.content, first);
  assert.deepEqual((await send("/api/admin/content/preview?page=portfolio", 200, undefined, cookie)).data.content, edited);
  await send("/api/admin/content/restore", 200, {revisionId:rev}, cookie);
  assert.deepEqual((await send("/api/admin/content/preview?page=portfolio", 200, undefined, cookie)).data.content, first);
  assert.deepEqual((await send("/api/content?page=home", 200)).data.content, home);
  assert.deepEqual(db.prepare("SELECT page_slug FROM site_content").all().map(r=>r.page_slug), ["home"]);
  assert.equal(db.prepare("SELECT count(*) AS events FROM audit_logs WHERE target_id='portfolio'").get()?.events, 4);
  // All placements share the existing settings table without touching CMS rows.
  const visualId="category-wedding";
  const secondId="reel-poster-1";
  const firstVisual={url:cover,altEn:"Studio wedding",altHi:"स्टूडियो वेडिंग"};
  const secondVisual={url:"https://media-assets-4sb.pages.dev/images/photography/poster.webp",altEn:"Film thumbnail",altHi:""};
  await send("/api/admin/site-assets",401);
  await send("/api/admin/site-assets/save",401,{id:visualId,asset:firstVisual});
  const editorSalt=randomBytes(16);
  db.prepare("INSERT INTO admin_users(id,email,password_hash,password_salt,role,is_active) VALUES ('p-editor',?,?,?,'editor',1)")
    .run("fixture-editor@example.test",pbkdf2Sync(password,editorSalt,100000,32,"sha256").toString("base64url"),editorSalt.toString("base64url"));
  const editor=(await send("/api/admin/login",200,{email:"fixture-editor@example.test",password})).cookie;
  assert.ok(editor);
  await send("/api/admin/site-assets/save",403,{id:visualId,asset:firstVisual},editor);
  await send("/api/admin/site-assets/publish",403,{id:visualId,asset:firstVisual},editor);
  await send("/api/admin/site-assets/save",400,{id:"unknown-slot",asset:firstVisual},cookie);
  await send("/api/admin/site-assets/save",400,{id:visualId,asset:{...firstVisual,url:"https://unapproved.example.test/image.webp"}},cookie);
  await send("/api/admin/site-assets/save",400,{id:visualId,asset:{...firstVisual,url:"https://media-assets-4sb.pages.dev/videos/photography/clip.mp4"}},cookie);
  await send("/api/admin/site-assets/publish",404,{id:visualId,asset:firstVisual},cookie);
  await send("/api/admin/site-assets/save",200,{id:visualId,asset:firstVisual},cookie);
  await send("/api/admin/site-assets/save",200,{id:secondId,asset:secondVisual},cookie);
  assert.deepEqual((await send("/api/site-assets",200)).data,{assets:{}});
  assert.deepEqual((await send("/api/admin/site-assets",200,undefined,cookie)).data.drafts[visualId],firstVisual);
  await send("/api/admin/site-assets/publish",409,{id:visualId,asset:secondVisual},cookie);
  await send("/api/admin/site-assets/publish",200,{id:visualId,asset:firstVisual},cookie);
  assert.deepEqual((await send("/api/site-assets",200)).data,{assets:{[visualId]:firstVisual}});
  const reset={url:"",altEn:"",altHi:""};
  await send("/api/admin/site-assets/save",200,{id:visualId,asset:reset},cookie);
  assert.deepEqual((await send("/api/site-assets",200)).data.assets[visualId],firstVisual);
  await send("/api/admin/site-assets/publish",200,{id:visualId,asset:reset},cookie);
  assert.deepEqual((await send("/api/site-assets",200)).data,{assets:{[visualId]:reset}});
  assert.deepEqual((await send("/api/content?page=home",200)).data.content,home);
  assert.deepEqual((await send("/api/content?page=portfolio",200)).data.content,first);
  assert.equal(db.prepare("SELECT count(*) AS events FROM audit_logs WHERE action='site_visual_published'").get()?.events,2);
  db.close();
});
