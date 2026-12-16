import { Film, Image as ImageIcon } from "lucide-react";
import { useEffect, useState } from "react";

type Kind = "image" | "video";
type MediaItem = { path: string; type: Kind; url: string; size?: number | null };
type Catalog = {items: MediaItem[]; source?: "github" | "saved"};
let cached: { expires: number; request: Promise<Catalog> } | undefined;

export function invalidateMediaLibrary() {
  cached = undefined;
}

function readLibrary() {
  if (cached && cached.expires > Date.now()) return cached.request;
  const controller = new AbortController();
  const timeout = window.setTimeout(()=>controller.abort(), 14500);
  const request = fetch("/api/admin/media-library", { cache: "no-store", credentials: "same-origin", signal: controller.signal })
    .then(async response => {
      if (!response.ok) throw new Error(response.status === 401 ? "sign_in" : "library_unavailable");
      const body = await response.json() as Catalog;
      if (!Array.isArray(body.items)) throw new Error("library_unavailable");
      if (body.source === "saved" && cached?.request === request) invalidateMediaLibrary();
      return body;
    }).catch(error => {
      if (cached?.request === request) invalidateMediaLibrary();
      throw error;
    }).finally(()=>window.clearTimeout(timeout));
  cached = { request, expires: Date.now() + 30_000 };
  return request;
}

export function MediaLibraryPicker({ kind, disabled, onSelect }: { kind: Kind; disabled?: boolean; onSelect: (url: string) => void }) {
  const [open,setOpen] = useState(false);
  const [attempt,setAttempt] = useState(0);
  const [catalog,setCatalog] = useState<Catalog>({items:[]});
  const [authExpired,setAuthExpired] = useState(false);
  const [state,setState] = useState<"loading" | "ready" | "error">("loading");
  const [search,setSearch] = useState("");
  const [limit,setLimit] = useState(12);
  useEffect(() => {
    if (!open) return;
    let active = true;
    setState("loading"); setAuthExpired(false);
    readLibrary().then(next => { if (active) { setCatalog(next); setState("ready"); } },
      (error: unknown) => { if (active) {setAuthExpired(error instanceof Error && error.message === "sign_in"); setState("error");} });
    return () => { active = false; };
  },[open,attempt]);

  const matches = catalog.items.filter(item => item.type === kind && item.path.toLowerCase().includes(search.trim().toLowerCase()));
  return <div className="admin-media-library">
    <button className={"button button-outline" + (kind === "video" ? " video-library-toggle" : "")} type="button" disabled={disabled} aria-expanded={open} onClick={() => setOpen(!open)}>
      {kind === "image" ? <ImageIcon size={16} aria-hidden="true" /> : <Film size={16} aria-hidden="true" />}
      {kind === "image" ? (open ? "Close media library" : "Choose existing photo") : (open ? "Close library" : "Video library")}
    </button>
    {open && <div className="admin-media-library-panel">
      <p>Choose a file already in GitHub. Nothing is uploaded or published when you select it.</p>
      {state === "loading" && <p role="status">Loading media library…</p>}
      {state === "error" && authExpired && <p role="status">Your admin session ended. <a href="/login/">Sign in again</a> to open the library.</p>}
      {state === "error" && !authExpired && <div role="status"><p>GitHub could not list your files. Retry, or use an approved direct link.</p>
        <button className="button button-outline" type="button" disabled={disabled} onClick={() => { invalidateMediaLibrary(); setAttempt(n => n + 1); }}>Retry</button></div>}
      {state === "ready" && <>
        {catalog.source === "saved" && <p role="status">Showing files already used on this site. The full GitHub library is temporarily unavailable.</p>}
        <label>Find by file name or folder<input type="search" value={search} onChange={e => { setSearch(e.target.value); setLimit(12); }} /></label>
        {!matches.length && <p role="status">{search.trim() ? "No matching files." : "No existing files of this type yet."}</p>}
        <div className="admin-media-library-grid">
          {matches.slice(0,limit).map(item => {
            const name = item.path.split("/").at(-1) ?? item.path;
            const category = item.path.startsWith("projects/") ? "Portfolio upload" : "Website upload";
            return <button key={item.path} className="admin-media-library-choice" type="button" disabled={disabled}
              aria-label={"Use " + name} title={item.path} onClick={() => { onSelect(item.url); setOpen(false); }}>
              {item.type === "image" ? <img src={item.url} alt="" loading="lazy" decoding="async" /> : <Film size={24} aria-hidden="true" />}
              <span><strong>{name}</strong><small>{category}{item.size ? " · " + (item.size / 1048576).toFixed(2) + " MiB" : ""}</small></span>
            </button>;
          })}
        </div>
        {matches.length > limit && <button className="button button-outline" type="button" disabled={disabled} onClick={()=>setLimit(n => n + 12)}>Show more ({matches.length-limit})</button>}
      </>}
    </div>}
  </div>;
}
