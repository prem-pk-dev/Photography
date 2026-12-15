import {createContext, useContext, useEffect, useState, type ReactNode} from "react";
import {localizedPath} from "./publicRoutes";
import type {Language} from "./data";

const languageFromUrl = (): Language => new URLSearchParams(window.location.search).get("lang") === "hi" ? "hi" : "en";
const SiteLanguage = createContext({language:"en" as Language, setLanguage:(_language:Language)=>{}});

export function SiteLanguageProvider({children}:{children:ReactNode}) {
  const [language, updateLanguage] = useState(languageFromUrl);
  useEffect(()=>{
    const sync = () => updateLanguage(languageFromUrl());
    window.addEventListener("popstate",sync);
    return () => window.removeEventListener("popstate",sync);
  },[]);
  return <SiteLanguage.Provider value={{language,setLanguage(next) {
    const {pathname,search,hash}=window.location;
    const nextUrl=localizedPath(pathname+search+hash,next);
    if (nextUrl !== pathname+search+hash) window.history.replaceState(window.history.state,"",nextUrl);
    updateLanguage(next);
  }}}>{children}</SiteLanguage.Provider>;
}

export const useLanguage = () => useContext(SiteLanguage);
export const useSiteLanguage = () => useLanguage().language;
