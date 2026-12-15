import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/index.ts";

function fixture() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(`
    CREATE TABLE categories (slug TEXT PRIMARY KEY, title_en TEXT, title_hi TEXT, sort_order INTEGER);
    CREATE TABLE projects (
      id TEXT PRIMARY KEY, slug TEXT UNIQUE, category_slug TEXT NOT NULL, cover_image_url TEXT,
      status TEXT, is_featured INTEGER, location TEXT, project_date TEXT, demo_label TEXT,
      created_at TEXT, updated_at TEXT
    );
    CREATE TABLE project_media (
      id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id), media_type TEXT,
      preview_url TEXT, original_key TEXT, alt_en TEXT, alt_hi TEXT,
      sort_order INTEGER, is_public INTEGER, created_at TEXT
    );
    CREATE TABLE project_translations (
      project_id TEXT, locale TEXT, title TEXT, description TEXT, PRIMARY KEY (project_id, locale)
    );
    CREATE TABLE audit_logs (id TEXT PRIMARY KEY, admin_user_id TEXT, action TEXT, target_type TEXT, target_id TEXT);
    INSERT INTO categories (slug) VALUES ('pre-wedding'), ('wedding');
    INSERT INTO projects (id, slug, category_slug, status, cover_image_url) VALUES
      ('first', 'first', 'pre-wedding', 'draft', 'https://example.test/original.jpg'),
      ('second', 'second', 'pre-wedding', 'published', ''),
      ('other', 'other', 'wedding', 'draft', '');
  `);
  function statement(query: string) {
    let values: Parameters<ReturnType<DatabaseSync["prepare"]>["run"]> = [];
    return {
      bind(...input: unknown[]) { values = input as typeof values; return this; },
      async first<T>() {
        if (query.includes("SELECT u.id, u.email, u.role FROM admin_sessions")) {
          return { id: "admin", email: "owner@example.test", role: "owner" } as T;
        }
        return (sqlite.prepare(query).get(...values) ?? null) as T | null;
      },
      async all<T>() { return { success: true, results: sqlite.prepare(query).all(...values) as T[] }; },
      apply() { return { success: true, meta: { changes: Number(sqlite.prepare(query).run(...values).changes) } }; },
      async run() { return this.apply(); },
    };
  }
  const db = {
    prepare: statement,
    async batch(statements: ReturnType<typeof statement>[]) {
      sqlite.exec("BEGIN");
      try {
        const results = statements.map(item => item.apply());
        sqlite.exec("COMMIT");
        return results;
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    },
  };
  const seed = (projectId: string, n: number) => {
    for (let i = 0; i < n; i++) sqlite.prepare(
      "INSERT INTO project_media (id, project_id, media_type, is_public) VALUES (?, ?, 'image', 0)"
    ).run(crypto.randomUUID(), projectId);
  };
  const request = (path: string, body?: Record<string, unknown> | FormData) =>
    worker.fetch(new Request("https://example.test/api/admin/projects" + path, {
      method: body ? "POST" : "GET",
      headers: { cookie: "__Host-gf_admin=test-session", ...(body && !(body instanceof FormData) ? { "content-type": "application/json" } : {}) },
      body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
    }), { DB: db, MEDIA_GITHUB_TOKEN: "test-token" });
  const add = (projectId: string, mediaType = "image") =>
    request("/media", { projectId, mediaType, previewUrl: "https://media-assets-4sb.pages.dev/test.jpg" });
  const move = (slug: string, categorySlug: string) =>
    request("/save", { slug, categorySlug, titleEn: "Example", titleHi: "उदाहरण", status: "draft" });
  const upload = () => {
    const form = new FormData();
    form.set("projectId", "first");
    form.set("publicAssetAcknowledged", "true");
    form.set("isCover", "true");
    form.set("isPublic", "true");
    form.set("file", new File([Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10, 0)], "test.png", { type: "image/png" }));
    return request("/media/upload", form);
  };
  return { sqlite, seed, add, move, upload, request };
}

test("category limit counts across projects and includes drafts, but not videos or unrelated categories", async () => {
  const f = fixture();
  try {
    f.seed("first", 6);
    f.seed("second", 3);
    const results = await Promise.all([f.add("first"), f.add("second")]);
    assert.deepEqual(results.map(x => x.status).sort(), [201, 409]);
    assert.deepEqual(await results.find(x => x.status === 409)?.json(), { error: "category_image_limit", limit: 10 });
    assert.equal((await f.add("first", "video")).status, 201);
    assert.equal((await f.add("other")).status, 201);
    const admin = await (await f.request("")).json() as { categoryImageLimit: number; categoryImageCounts: Record<string, number> };
    assert.equal(admin.categoryImageLimit, 10);
    assert.deepEqual(admin.categoryImageCounts, { "pre-wedding": 10, wedding: 1 });
  } finally { f.sqlite.close(); }
});

test("a category move that would exceed the cap is rejected without changing the project", async () => {
  const f = fixture();
  try {
    f.seed("first", 9);
    f.seed("other", 2);
    assert.equal((await f.move("other", "pre-wedding")).status, 409);
    assert.equal(f.sqlite.prepare("SELECT category_slug FROM projects WHERE id = 'other'").get()?.category_slug, "wedding");
    assert.equal((await f.move("first", "pre-wedding")).status, 200);
    assert.equal((await f.move("second", "wedding")).status, 200);
    f.sqlite.prepare("DELETE FROM project_media WHERE id IN (SELECT id FROM project_media WHERE project_id = 'other' LIMIT 1)").run();
    assert.equal((await f.move("other", "pre-wedding")).status, 200);
  } finally { f.sqlite.close(); }
});

test("upload rejects a full category before GitHub and rolls back a GitHub PUT if the final slot is lost", async (t) => {
  const f = fixture();
  const methods: string[] = [];
  t.mock.method(globalThis, "fetch", async (_input: unknown, init?: RequestInit) => {
    methods.push(init?.method ?? "GET");
    if (init?.method === "DELETE") return new Response(null, { status: 204 });
    f.seed("second", 1); // The competing upload wins while GitHub is processing our PUT.
    return Response.json({ content: { sha: "blob" }, commit: { sha: "commit" } }, { status: 201 });
  });
  try {
    f.seed("first", 9);
    const rejected = await f.upload();
    assert.equal(rejected.status, 409);
    assert.deepEqual(await rejected.json(), { error: "category_image_limit", limit: 10 });
    assert.deepEqual(methods, ["PUT", "DELETE"]);
    assert.equal(f.sqlite.prepare("SELECT cover_image_url FROM projects WHERE id = 'first'").get()?.cover_image_url, "https://example.test/original.jpg");
    assert.equal(f.sqlite.prepare("SELECT COUNT(*) AS n FROM audit_logs").get()?.n, 0);
    assert.equal((await f.upload()).status, 409);
    assert.deepEqual(methods, ["PUT", "DELETE"]);
  } finally { f.sqlite.close(); }
});
