import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import Pages from "./Pages";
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

createRoot(document.getElementById("root")!).render(
  <React.StrictMode><SiteAssetsProvider>{app}</SiteAssetsProvider></React.StrictMode>
);
