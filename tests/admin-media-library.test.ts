import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/index.ts";

const commit = "a".repeat(40);
const tree = "b".repeat(40);
const endpoint = "https://example.test/api/admin/media-library";
const ownerCookie = "__Host-gf_admin=fixture";
const file = "site-assets/hero/wedding.jpg";
const reel = "projects/project-1/story.mp4";

function database(role: "owner" | "editor") {
  return {
    prepare(query: string) {
      assert.match(query, /SELECT u.id, u.email, u.role FROM admin_sessions/);
      return {
        bind() { return this; },
        async first<T>() { return { id:"fixture-admin", role, email:"example@example.test" } as T; },
        async run() { throw Error("library must be read-only"); },
        async all<T>() { return {success:true,results:[] as T[]}; },
      };
    }
  };
}

test("media library requires a valid Admin session and returns no-cache responses", async () => {
  const r = await worker.fetch(new Request(endpoint), { DB: database("owner"), MEDIA_GITHUB_TOKEN: "fixture" });
  assert.equal(r.status,401);
  assert.equal(r.headers.get("cache-control"),"no-store");
  const noToken = await worker.fetch(new Request(endpoint,{headers:{cookie:ownerCookie}}), {DB:database("owner")});
  assert.equal(noToken.status,503);
});

test("media library reads the active GitHub tree without copying bytes and returns only pinned supported files", async t => {
  const calls: string[]=[];
  t.mock.method(globalThis,"fetch",async (url: string, options: RequestInit) => {
    calls.push(String(url));
    assert.equal(options.method,"GET");
    assert.equal(options.redirect,"error");
    const objects = [file,reel,"README.md","site-assets/hero/../private.jpg","site-assets/hero/rejected.svg"]
      .map(path => ({path,type:"blob",mode:"100644",size:123}));
    objects.push({path:"site-assets/hero/link.jpg",type:"blob",mode:"120000",size:50});
    return Response.json(url.endsWith("/commits/main") ? {sha:commit,commit:{tree:{sha:tree}}} : {tree:objects});
  });
  const r = await worker.fetch(new Request(endpoint,{headers:{cookie:ownerCookie}}),{DB:database("editor"),MEDIA_GITHUB_TOKEN:"fixture"});
  assert.equal(r.status,200);
  assert.equal(r.headers.get("cache-control"),"no-store");
  const {items} = await r.json();
  assert.deepEqual(items.map((x:{path:string,type:string,url:string}) => [x.path,x.type,x.url]),[
    [reel,"video","https://raw.githubusercontent.com/prem-pk-dev/PHOTOGRAPHY-MEDIA/"+commit+"/"+reel],
    [file,"image","https://raw.githubusercontent.com/prem-pk-dev/PHOTOGRAPHY-MEDIA/"+commit+"/"+file]
  ]);
  const repo = "https://api.github.com/repos/prem-pk-dev/PHOTOGRAPHY-MEDIA";
  assert.deepEqual(calls,[repo+"/commits/main",repo+"/git/trees/"+tree+"?recursive=1"]);
});

test("incomplete GitHub responses show a retryable library error, not an empty result",async t=>{
  t.mock.method(globalThis,"fetch",async (url: string) => Response.json(url.endsWith("/commits/main") ? {sha:commit,commit:{tree:{sha:tree}}} : {truncated:true,tree:[]}));
  const r=await worker.fetch(new Request(endpoint,{headers:{cookie:ownerCookie}}),{DB:database("owner"),MEDIA_GITHUB_TOKEN:"fixture"});
  assert.equal(r.status,503);
  assert.deepEqual(await r.json(),{error:"media_library_unavailable"});
});
