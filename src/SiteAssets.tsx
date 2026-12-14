import {createContext, useContext, useEffect, useState, type ReactNode} from "react";
import {assetSlots, defaultBrandFavicon, defaultBrandLogo, type AssetMap} from "./assetSlots";

const defaultAssets:AssetMap={};
const SiteAssetsContext=createContext<AssetMap | null>(null);
export const usePendingSiteAssets = () => useContext(SiteAssetsContext);
export const useSiteAssets = () => usePendingSiteAssets() ?? defaultAssets;

export function SiteAssetsProvider({children}:{children:ReactNode}) {
  const [assets,setAssets]=useState<AssetMap | null>(null);
  const [previewStatus,setPreviewStatus]=useState("");
  const path=window.location.pathname.replace(/\/$/,"") || "/";
  const admin=["/admin","/login","/register"].includes(path);
  const id=new URLSearchParams(window.location.search).get("asset-preview");
  const slot=assetSlots.find(item=>item.id===id);
  useEffect(()=>{
    if (admin) return;
    const ctrl=new AbortController();
    const timeout=window.setTimeout(()=>{setAssets(defaultAssets);ctrl.abort();if(slot)setPreviewStatus("The asset draft could not load. Showing default assets.");},8000);
    const endpoint=slot ? "/api/admin/site-assets" : "/api/site-assets";
    fetch(endpoint,{signal:ctrl.signal,cache:"no-store",credentials:slot ? "same-origin" : "omit"})
      .then(async r=>{
        if (r.status===401 && slot) {window.location.replace("/login");return;}
        if (!r.ok) throw new Error("asset_load");
        const data=await r.json() as {assets?:AssetMap;drafts?:AssetMap};
        if (ctrl.signal.aborted) return;
        const draft=slot && data.drafts?.[slot.id];
        setAssets(draft && slot ? {...data.assets,[slot.id]:draft} : data.assets || {});
        if (slot) setPreviewStatus(draft ? "Previewing saved asset draft: "+slot.label : "No saved draft for "+slot.label+". Showing live assets.");
      }).catch(()=>{if (!ctrl.signal.aborted) {setAssets(defaultAssets);if (slot) setPreviewStatus("The asset draft could not load. Showing default assets.");}}).finally(()=>window.clearTimeout(timeout));
    return ()=>{window.clearTimeout(timeout);ctrl.abort();};
  },[admin,slot]);
  useEffect(()=>{
    const icon=assets?.["brand-favicon"]?.url;
    const link=document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!icon || !link) return;
    const defaultHref=link.getAttribute("href") || defaultBrandFavicon;
    const defaultType=link.getAttribute("type");
    link.href=icon;
    link.removeAttribute("type");
    return ()=>{link.href=defaultHref;if(defaultType)link.type=defaultType;};
  },[assets]);
  return <SiteAssetsContext.Provider value={assets}>
    {slot && !admin && <div className="asset-preview-banner" role="status">{previewStatus || "Loading private asset preview…"}</div>}
    {children}
  </SiteAssetsContext.Provider>;
}

export function SiteLogo({fallback}:{fallback:ReactNode}) {
  const customLogo=useSiteAssets()["brand-logo"]?.url;
  const [failed,setFailed]=useState<Set<string>>(() => new Set());
  const logo=customLogo && !failed.has(customLogo) ? customLogo : defaultBrandLogo;
  return !failed.has(logo) ? <img className="site-logo-image" src={logo} alt="" width={38} height={32}
    onError={() => setFailed(current => new Set(current).add(logo))}/> : <>{fallback}</>;
}
