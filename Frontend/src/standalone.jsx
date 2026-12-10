// Entry for the standalone module pages (de-with-rcm.html, de-without-rcm.html).
// Only the one module is mounted: no module menu, no "All modules" link and no
// routing, so the user cannot navigate to any other module from this page.
import React from "react";
import ReactDOM from "react-dom/client";
import Navbar from "./components/Navbar";
import Workspace from "./Workspace";
import { deWithRcmModule, deWithoutRcmModule } from "./modules/de-common/config.jsx";
import "./index.css";

const STANDALONE = { [deWithRcmModule.id]: deWithRcmModule, [deWithoutRcmModule.id]: deWithoutRcmModule };

const root = document.getElementById("root");
const mod = STANDALONE[root.dataset.module];
const embed = ["1", "true", "yes"].includes((new URLSearchParams(window.location.search).get("embed") || "").toLowerCase());

function Standalone() {
  if (!mod) return <div style={{ padding: 40, fontFamily: "sans-serif" }}>Module not found.</div>;
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh" }}>
      {!embed && <Navbar activeModule={mod} />}
      <div style={{ flex: 1, minHeight: 0 }}>
        <Workspace config={mod} onBack={null} />
      </div>
    </div>
  );
}

if (mod) document.title = `${mod.menu.title} · Agentic Controls Testing`;
ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <Standalone />
  </React.StrictMode>
);
