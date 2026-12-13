const repository = "prem-pk-dev/PHOTOGRAPHY-MEDIA";
const shaPattern = /^[0-9a-f]{40}$/i;

export async function listReusableMedia(token: string) {
  const signal = AbortSignal.timeout(10000);
  const get = async (path: string) => {
    const response = await fetch("https://api.github.com/repos/" + repository + path, {
      method: "GET", signal, redirect: "error",
      headers: { accept: "application/vnd.github+json", "user-agent": "Golden-Films-Media-Library", authorization: "Bearer " + token },
    });
    if (!response.ok) throw new Error("media_library_upstream");
    return response.json();
  };

  // Pin both the directory listing and the eventual URLs to the same snapshot.
  const commit = await get("/commits/main") as { sha?: string; commit?: { tree?: { sha?: string } } };
  const treeSha = commit.commit?.tree?.sha;
  if (typeof commit.sha !== "string" || !shaPattern.test(commit.sha) || typeof treeSha !== "string" || !shaPattern.test(treeSha)) throw new Error("media_library_bad_commit");
  const data = await get("/git/trees/" + treeSha + "?recursive=1") as {
    truncated?: boolean;
    tree?: { path?: unknown; type?: string; mode?: string; size?: number }[];
  };
  if (!Array.isArray(data.tree) || data.truncated) throw new Error("media_library_incomplete");
  const root = "https://raw.githubusercontent.com/" + repository + "/" + commit.sha + "/";
  return data.tree.flatMap(item => {
    const path = item.path;
    if (item.type !== "blob" || item.mode !== "100644" || typeof path !== "string" || path.length > 290 ||
        !/^(site-assets\/(hero|reel)|projects\/[a-zA-Z0-9_-]+)\/[a-zA-Z0-9_-]+\.(jpe?g|png|webp|gif|mp4|webm)$/i.test(path)) return [];
    const type: "image" | "video" = /\.(mp4|webm)$/i.test(path) ? "video" : "image";
    return [{ path, type, url: root + path, size: Number.isSafeInteger(item.size) && item.size! >= 0 ? item.size : null }];
  }).sort((a,b) => a.path.localeCompare(b.path));
}
