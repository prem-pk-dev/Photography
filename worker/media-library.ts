const repository = "prem-pk-dev/PHOTOGRAPHY-MEDIA";
const shaPattern = /^[0-9a-f]{40}$/i;
const mediaPath = /^(site-assets\/(hero|reel)|projects\/[a-zA-Z0-9_-]+)\/[a-zA-Z0-9_-]+\.(jpe?g|png|webp|gif|mp4|webm)$/i;
const rawRoot = "https://raw.githubusercontent.com/" + repository + "/";
type LibraryItem = {path: string; type: "image" | "video"; url: string; size: number | null};

function catalogItem(path: string, revision: string, size?: number): LibraryItem | null {
  if (path.length > 290 || !mediaPath.test(path) || !shaPattern.test(revision)) return null;
  return {path, type: /\.(mp4|webm)$/i.test(path) ? "video" : "image",
    url: rawRoot + revision + "/" + path, size: Number.isSafeInteger(size) && size! >= 0 ? size! : null};
}

export function reusableSavedMedia(values: unknown[]): LibraryItem[] {
  const unique = new Map<string, LibraryItem>();
  for (const value of values) {
    if (typeof value !== "string" || !value.startsWith(rawRoot)) continue;
    const rest = value.slice(rawRoot.length);
    const item = catalogItem(rest.slice(41), rest.slice(0,40));
    if (item && rest[40] === "/" && !unique.has(item.path)) unique.set(item.path, item);
  }
  return [...unique.values()].sort((a,b) => a.path.localeCompare(b.path));
}

async function getCatalog(token?: string) {
  const signal = AbortSignal.timeout(4500);
  const get = async (path: string) => {
    const response = await fetch("https://api.github.com/repos/" + repository + path, {
      method: "GET", signal, redirect: "error",
      headers: {
        accept: "application/vnd.github+json", "user-agent": "Golden-Films-Media-Library",
        ...(token ? {authorization: "Bearer " + token} : {}),
      },
    });
    if (!response.ok) throw new Error("media_library_upstream");
    return response.json();
  };

  // Resolve the repository snapshot once so URLs cannot silently change after selection.
  const commit = await get("/commits/main") as {sha?: string; commit?: {tree?: {sha?: string}}};
  const treeSha = commit.commit?.tree?.sha;
  if (typeof commit.sha !== "string" || !shaPattern.test(commit.sha) ||
      typeof treeSha !== "string" || !shaPattern.test(treeSha)) throw new Error("media_library_bad_commit");
  const data = await get("/git/trees/" + treeSha + "?recursive=1") as {
    truncated?: boolean; tree?: {path?: unknown; type?: string; mode?: string; size?: number}[];
  };
  if (!Array.isArray(data.tree) || data.truncated) throw new Error("media_library_incomplete");
  return data.tree.flatMap(item => {
    if (item.type !== "blob" || item.mode !== "100644" || typeof item.path !== "string") return [];
    const result = catalogItem(item.path, commit.sha!, item.size);
    return result ? [result] : [];
  }).sort((a,b)=>a.path.localeCompare(b.path));
}

export async function listReusableMedia(token?: string) {
  // The repository is public. Reading it must not depend on the write credential.
  // When the public endpoint is throttled or unavailable, the configured token
  // gives the same fixed repository a second route without reaching the browser.
  try { return await getCatalog(); }
  catch (error) {
    if (!token) throw error;
    return getCatalog(token);
  }
}
