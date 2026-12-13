import { Film, Image as ImageIcon } from "lucide-react";
import { useEffect, useState } from "react";

type Kind = "image" | "video";
type MediaItem = { path: string; type: Kind; url: string; size?: number | null };
let cached: { expires: number; request: Promise<MediaItem[]> } | undefined;

export function invalidateMediaLibrary() {
  cached = undefined;
}

function readLibrary() {
  if (cached && cached.expires > Date.now()) return cached.request;
  const request = fetch("/api/admin/media-library", { cache: "no-store", credentials: "same-origin", signal: AbortSignal.timeout(14000) })
    .then(async response => {
      if (!response.ok) throw new Error("library_unavailable");
      const body = await response.json() as { items?: MediaItem[] };
      if (!Array.isArray(body.items)) throw new Error("library_unavailable");
      return body.items;
    }).catch(error => {
      if (cached?.request === request) invalidateMediaLibrary();
      throw error;
    });
  cached = { request, expires: Date.now() + 30_000 };
  return request;
}

export function MediaLibraryPicker({ kind, disabled, onSelect }: { kind: Kind; disabled?: boolean; onSelect: (url: string) => void }) {
  const [open,setOpen] = useState(false);
  const [attempt,setAttempt] = useState(0);
  const [items,setItems] = useState<MediaItem[]>([]);
  const [state,setState] = useState<"loading" | "ready" | "error">("loading");
  const [search,setSearch] = useState("");
  const [limit,setLimit] = useState(12);
  useEffect(() => {
    if (!open) return;
    let active = true;
    setState("loading");
    readLibrary().then(files => { if (active) { setItems(files); setState("ready"); } },
      () => { if (active) setState("error"); });
    return () => { active = false; };
  },[open,attempt]);

  const matches = items.filter(item => item.type === kind && item.path.toLowerCase().includes(search.trim().toLowerCase()));
  return <div className="admin-media-library">
    <button className="button button-outline" type="button" disabled={disabled} aria-expanded={open} onClick={() => setOpen(!open)}>
      {kind === "image" ? <ImageIcon size={16} aria-hidden="true" /> : <Film size={16} aria-hidden="true" />}
      {open ? "Close media library" : kind === "image" ? "Choose existing photo" : "Choose existing video"}
    </button>
    {open && <div className="admin-media-library-panel">
      <p>Choose a file already in GitHub. Nothing is uploaded or published when you select it.</p>
      {state === "loading" && <p role="status">Loading media library…</p>}
      {state === "error" && <div role="status"><p>Media library unavailable. Retry or use a direct link.</p>
        <button className="button button-outline" type="button" disabled={disabled} onClick={() => setAttempt(n => n + 1)}>Retry</button></div>}
      {state === "ready" && <>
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
