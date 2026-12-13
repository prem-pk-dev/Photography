import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import Pages from "./Pages";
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
const hindi = new URLSearchParams(window.location.search).get("lang") === "hi";

createRoot(document.getElementById("root")!).render(
  <React.StrictMode><SiteAssetsProvider>{publicPage ? <PhotoViewer hindi={hindi}>{app}</PhotoViewer> : app}</SiteAssetsProvider></React.StrictMode>
);
