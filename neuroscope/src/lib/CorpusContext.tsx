import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Corpus } from "./shared/search";
import { browserSource } from "./data";

type State = { status: "loading" } | { status: "error"; error: string } | { status: "ready"; corpus: Corpus };
const Ctx = createContext<State>({ status: "loading" });
let singleton: Promise<Corpus> | null = null;
export function loadCorpus(): Promise<Corpus> {
  if (!singleton) { singleton = new Corpus(browserSource).init(); singleton.catch(() => { singleton = null; }); }
  return singleton;
}
export function CorpusProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<State>({ status: "loading" });
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true; setS({ status: "loading" });
    loadCorpus().then(c => alive && setS({ status: "ready", corpus: c })).catch(e => alive && setS({ status: "error", error: e instanceof Error ? e.message : String(e) }));
    return () => { alive = false; };
  }, [n]);
  return <Ctx.Provider value={s}>{s.status === "error" ? <CorpusError message={s.error} retry={() => setN(x => x + 1)} /> : children}</Ctx.Provider>;
}
function CorpusError({ message, retry }: { message: string; retry: () => void }) {
  return <div role="alert" className="mx-auto mt-24 max-w-lg panel p-6 text-center"><h2 className="text-2xl">The research index could not be loaded</h2><p className="mt-2 text-mute">{message}</p><button className="btn mt-4" onClick={retry}>Try again</button></div>;
}
export function useCorpusState(): State { return useContext(Ctx); }
/** The loaded corpus, or null while loading. */
export function useCorpus(): Corpus | null { const s = useContext(Ctx); return s.status === "ready" ? s.corpus : null; }
