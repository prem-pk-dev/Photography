import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import Pages from "./Pages";
import {SiteLanguageProvider,useSiteLanguage} from "./SiteLanguage";
import {PhotoViewer} from "./PhotoViewer";
import {SiteAssetsProvider} from "./SiteAssets";
import "./styles.css";
import "./edition.css";
import "./public-studio.css";
import "./admin-studio.css";
import "./studio-theme.css";
import "./studio-layout.css";
import "./studio-interaction.css";
import "./studio-editorial.css";

const path = window.location.pathname.replace(/\/$/, "") || "/";
const app = path === "/" ? <App /> : <Pages />;

const publicPage = !["/admin", "/login", "/register"].includes(path);
function SiteEntry() {
  const language=useSiteLanguage();
  return publicPage ? <PhotoViewer hindi={language === "hi"}>{app}</PhotoViewer> : app;
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode><SiteLanguageProvider><SiteAssetsProvider><SiteEntry /></SiteAssetsProvider></SiteLanguageProvider></React.StrictMode>
);


// Installing is optional. Registration never delays or replaces the page's network requests.
if (publicPage && "serviceWorker" in navigator && window.isSecureContext) {
  const register = () => {
    void navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => {
      // The website still works normally if the browser disables service workers.
    });
  };
  if (document.readyState === "complete") register();
  else window.addEventListener("load", register, { once: true });
}
