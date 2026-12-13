import { useCallback, useState } from "react";
import Shell, { type View } from "./components/Shell";
import { ReferencePanelProvider } from "./context/ReferencePanel";
import type { Navigate, Preset } from "./navigation";
import AnalysisPage from "./pages/AnalysisPage";
import ComparisonPage from "./pages/ComparisonPage";
import DashboardPage from "./pages/DashboardPage";
import DatabasePage from "./pages/DatabasePage";
import LearnPage from "./pages/LearnPage";
import LibraryPage from "./pages/LibraryPage";
import MethodsPage from "./pages/MethodsPage";
import PublicDataPage from "./pages/PublicDataPage";

export default function App() {
  const [view, setView] = useState<View>("dashboard");
  const [preset, setPreset] = useState<Preset | undefined>();
  const navigate = useCallback<Navigate>((next, options) => {
    setPreset(options ? { ...options, nonce: Date.now() } : undefined);
    setView(next);
    window.scrollTo(0, 0);
  }, []);
  return (
    <ReferencePanelProvider>
      <Shell view={view} setView={(next) => navigate(next)}>
        {/* Pages stay mounted so results survive switching sections */}
        <div hidden={view !== "dashboard"}><DashboardPage navigate={navigate} /></div>
        <div hidden={view !== "database"}><DatabasePage navigate={navigate} preset={preset} /></div>
        <div hidden={view !== "analysis"}><AnalysisPage navigate={navigate} /></div>
        <div hidden={view !== "comparison"}><ComparisonPage /></div>
        <div hidden={view !== "public"}><PublicDataPage /></div>
        <div hidden={view !== "library"}><LibraryPage preset={preset} /></div>
        <div hidden={view !== "methods"}><MethodsPage navigate={navigate} /></div>
        <div hidden={view !== "teaching"}><LearnPage /></div>
      </Shell>
    </ReferencePanelProvider>
  );
}
