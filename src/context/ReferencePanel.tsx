import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { loadReferencePanel, readCachedPanel, type Reference } from "../lib/screening";

type Loading = { stage: string; progress: number };

type ReferencePanelState = {
  panelRefs: Reference[];
  userRefs: Reference[];
  setUserRefs: (refs: Reference[]) => void;
  failed: string[];
  loading: Loading | null;
  /** Returns the panel, downloading it from NCBI if it is not already loaded. */
  ensurePanel: (force?: boolean) => Promise<Reference[]>;
};

const Context = createContext<ReferencePanelState | null>(null);

export function ReferencePanelProvider({ children }: { children: ReactNode }) {
  const [panelRefs, setPanelRefs] = useState<Reference[]>(() => readCachedPanel() ?? []);
  const [userRefs, setUserRefs] = useState<Reference[]>([]);
  const [failed, setFailed] = useState<string[]>([]);
  const [loading, setLoading] = useState<Loading | null>(null);

  const ensurePanel = useCallback(
    async (force = false) => {
      if (panelRefs.length && !force) return panelRefs;
      setLoading({ stage: "Resolving 16S references from NCBI RefSeq", progress: 0 });
      try {
        const load = await loadReferencePanel((done, total, label) => setLoading({ stage: `Downloading reference ${Math.min(done + 1, total)} of ${total}: ${label}`, progress: Math.round((done / total) * 100) }), force);
        setPanelRefs(load.references);
        setFailed(load.failed);
        return load.references;
      } finally {
        setLoading(null);
      }
    },
    [panelRefs],
  );

  const value = useMemo(() => ({ panelRefs, userRefs, setUserRefs, failed, loading, ensurePanel }), [panelRefs, userRefs, failed, loading, ensurePanel]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useReferencePanel() {
  const value = useContext(Context);
  if (!value) throw new Error("useReferencePanel must be used inside ReferencePanelProvider");
  return value;
}
