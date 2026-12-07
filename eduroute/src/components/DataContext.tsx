import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { buildIndex, fetchDataset, type DataIndex } from "../lib/dataset";
import { ErrorState, Skeleton } from "./ui";

interface Ctx { index: DataIndex }
const DataCtx = createContext<Ctx | null>(null);
export function useData(): Ctx { const c = useContext(DataCtx); if (!c) throw new Error("useData must be used inside DataProvider"); return c; }

export function DataProvider({ children, loader = fetchDataset }: { children: ReactNode; loader?: () => ReturnType<typeof fetchDataset> }) {
  const [state, setState] = useState<{ status: "loading" } | { status: "error"; message: string } | { status: "ready"; index: DataIndex }>({ status: "loading" });
  const load = useCallback(() => {
    setState({ status: "loading" });
    loader().then((d) => setState({ status: "ready", index: buildIndex(d) })).catch((e: Error) => setState({ status: "error", message: e.message }));
  }, [loader]);
  useEffect(load, [load]);
  const value = useMemo(() => (state.status === "ready" ? { index: state.index } : null), [state]);
  if (state.status === "loading") return <div className="mx-auto max-w-3xl space-y-4 p-10" aria-busy="true" aria-label="Loading data"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-40 w-full" /><Skeleton className="h-40 w-full" /></div>;
  if (state.status === "error") return <div className="mx-auto max-w-xl p-10"><ErrorState title="The data could not be loaded" onRetry={load}>{state.message} Check your connection and try again.</ErrorState></div>;
  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}
