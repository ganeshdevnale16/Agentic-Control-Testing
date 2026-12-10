import { useCallback, useEffect, useState } from "react";
import Navbar from "./components/Navbar";
import ModuleMenu from "./components/ModuleMenu";
import Workspace from "./Workspace";
import { MODULES } from "./modules";

// Every module has its own URL so it can be linked to or embedded on its own:
//   #/de-with-rcm              opens the module
//   #/de-with-rcm?embed=1      opens it without the top bar and the "All modules" link (for iframes)
// Hash routing keeps this working on GitHub Pages and any static host.
function readRoute() {
  const raw = window.location.hash.replace(/^#\/?/, "");
  const [path, query = ""] = raw.split("?");
  const params = new URLSearchParams(query || window.location.search);
  const id = decodeURIComponent(path.split("/")[0] || "") || params.get("module") || "";
  const mod = MODULES.find((m) => m.id === id && !m.comingSoon) || null;
  const embed = ["1", "true", "yes"].includes((params.get("embed") || "").toLowerCase());
  return { mod, embed };
}

export default function App() {
  const [route, setRoute] = useState(readRoute);

  useEffect(() => {
    const onChange = () => setRoute(readRoute());
    window.addEventListener("hashchange", onChange);
    window.addEventListener("popstate", onChange);
    return () => {
      window.removeEventListener("hashchange", onChange);
      window.removeEventListener("popstate", onChange);
    };
  }, []);

  const { mod: activeModule, embed } = route;

  useEffect(() => {
    document.title = activeModule ? `${activeModule.menu.title} · Agentic Controls Testing` : "Agentic Controls Testing";
  }, [activeModule]);

  const open = useCallback((mod) => {
    window.location.hash = `/${mod.id}`;
  }, []);
  const home = useCallback(() => {
    // drop the hash without leaving a "#" in the address bar
    history.pushState(null, "", window.location.pathname + window.location.search);
    setRoute(readRoute());
  }, []);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh" }}>
      {!embed && <Navbar activeModule={activeModule} onHome={home} />}
      <div style={{ flex: 1, minHeight: 0 }}>
        {activeModule ? (
          <Workspace key={activeModule.id} config={activeModule} onBack={embed ? null : home} />
        ) : (
          <ModuleMenu modules={MODULES} onSelect={open} />
        )}
      </div>
    </div>
  );
}
