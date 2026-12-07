"use client";
import { Activity, BookOpen, Dna, FlaskConical, MessagesSquare, Network, Pill } from "lucide-react";
import { Chip, Empty, ErrorState, formatDateTime, LoadingBlock, PageHeader, Panel, PanelTitle, prettyStatus } from "@/components/ui";
import { PublicationMini } from "@/components/PublicationCard";
import { phaseLabel, statusTone } from "@/components/RelatedTrials";
import { useApi } from "@/lib/hooks";
import type { Publication, Trial } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";

interface Stats { stats: { key: string; label: string; value: number | null; source: string; url: string }[]; retrievedAt: string }
interface Trending { topics: { topic: string; recent: number | null; yearEarlier: number | null; change: number | null }[]; windows: { recent: string[]; yearEarlier: string[] }; method: string; retrievedAt: string }

const SECTIONS = [
  { href: "/research/", icon: BookOpen, title: "Research explorer", text: "Search Europe PMC and PubMed" },
  { href: "/diseases/", icon: Activity, title: "Disease explorer", text: "Mechanisms, genes, trials" },
  { href: "/genes/", icon: Dna, title: "Gene & protein explorer", text: "NCBI, Ensembl, UniProt" },
  { href: "/drugs/", icon: Pill, title: "Drug intelligence", text: "Labels, approvals, FAERS" },
  { href: "/trials/", icon: FlaskConical, title: "Clinical trial explorer", text: "ClinicalTrials.gov registry" },
  { href: "/graph/", icon: Network, title: "Knowledge graph", text: "Evidence-linked connections" },
  { href: "/assistant/", icon: MessagesSquare, title: "AI research assistant", text: "Grounded, cited answers" },
];

function compact(n: number) {
  return n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 10_000 ? `${Math.round(n / 1000)}k` : n.toLocaleString("en");
}

export default function DashboardPage() {
  const w = useWorkspace();
  const stats = useApi<Stats>("stats");
  const recent = useApi<{ results: Publication[]; retrievedAt: string }>("publications/recent");
  const trending = useApi<Trending>("publications/trending");
  const trials = useApi<{ results: Trial[]; retrievedAt: string }>("trials/updates");
  const viewedPubs = w.recentEntities.filter((e) => e.type === "publication").slice(0, 5);
  const diseases = w.recentEntities.filter((e) => e.type === "disease").slice(0, 6);
  const maxChange = Math.max(0.01, ...(trending.data?.topics.map((t) => Math.abs(t.change ?? 0)) ?? [0]));

  return (
    <>
      <PageHeader title="Scientific dashboard" description="Live signals from the biomedical literature and the clinical trial registry, alongside what you have been exploring." />

      <section aria-label="Live statistics" className="glass rounded-2xl px-5 py-4 mb-6">
        {stats.loading && <LoadingBlock lines={1} label="Fetching live counts" />}
        {stats.error && <ErrorState error={stats.error} onRetry={stats.reload} compact />}
        {stats.data && (
          <>
            <dl className="grid grid-cols-2 md:grid-cols-5 gap-5">
              {stats.data.stats.map((s) => (
                <div key={s.key}>
                  <dd className="text-[1.6rem] text-white tabular-nums leading-none">{s.value === null ? "—" : compact(s.value)}</dd>
                  <dt className="text-[12.5px] text-muted mt-1.5 leading-snug">{s.label}</dt>
                </div>
              ))}
            </dl>
            <p className="text-[11.5px] text-muted mt-3">Live counts from Europe PMC, ClinicalTrials.gov and UniProt, retrieved {formatDateTime(stats.data.retrievedAt)}. A dash means the source was unreachable.</p>
          </>
        )}
      </section>

      <div className="grid xl:grid-cols-3 gap-6">
        <Panel className="xl:col-span-2">
          <PanelTitle aside={<a href="/research/?sort=date&q=HAS_ABSTRACT:y" className="text-sm text-cyan hover:underline">More</a>}>Recent research discoveries</PanelTitle>
          {recent.loading && <LoadingBlock lines={6} label="Loading newest publications" />}
          {recent.error && <ErrorState error={recent.error} onRetry={recent.reload} compact />}
          {recent.data && (
            <>
              <ul>{recent.data.results.map((p) => <PublicationMini key={p.id} p={p} />)}</ul>
              <p className="text-xs text-muted mt-3">Newest research articles with abstracts in oncology, neuroscience, immunology, genomics and infectious disease (Europe PMC, sorted by first publication date). New does not mean confirmed.</p>
            </>
          )}
        </Panel>

        <Panel>
          <PanelTitle>Trending research topics</PanelTitle>
          {trending.loading && <LoadingBlock lines={6} label="Counting publications" />}
          {trending.error && <ErrorState error={trending.error} onRetry={trending.reload} compact />}
          {trending.data && (
            <>
              <ul className="space-y-2.5">
                {trending.data.topics.map((t) => (
                  <li key={t.topic}>
                    <a href={`/research/?q=${encodeURIComponent(`"${t.topic}"`)}&sort=date`} className="flex items-baseline justify-between gap-2 text-[13.5px] hover:text-cyan">
                      <span className="text-soft">{t.topic}</span>
                      <span className={`tabular-nums text-xs ${t.change === null ? "text-muted" : t.change >= 0 ? "text-ok" : "text-warn"}`}>
                        {t.change === null ? "n/a" : `${t.change >= 0 ? "+" : ""}${Math.round(t.change * 100)}%`}
                      </span>
                    </a>
                    <div className="h-1 rounded-full bg-white/6 mt-1 overflow-hidden" aria-hidden>
                      <div className={`h-full ${t.change !== null && t.change >= 0 ? "bg-ok/70" : "bg-warn/70"}`} style={{ width: `${(Math.abs(t.change ?? 0) / maxChange) * 100}%` }} />
                    </div>
                    <span className="text-[11px] text-muted tabular-nums">{t.recent?.toLocaleString("en") ?? "—"} papers vs {t.yearEarlier?.toLocaleString("en") ?? "—"} a year earlier</span>
                  </li>
                ))}
              </ul>
              <details className="mt-3">
                <summary className="text-xs text-muted cursor-pointer hover:text-soft">How this is calculated</summary>
                <p className="text-xs text-muted mt-1">{trending.data.method} Window {trending.data.windows.recent.join(" to ")}.</p>
              </details>
            </>
          )}
        </Panel>

        <Panel className="xl:col-span-2">
          <PanelTitle aside={<a href="/trials/?condition=&term=AREA%5BStudyType%5DINTERVENTIONAL&status=RECRUITING&sort=updated" className="text-sm text-cyan hover:underline">More</a>}>Clinical trial updates</PanelTitle>
          {trials.loading && <LoadingBlock lines={5} label="Loading registry updates" />}
          {trials.error && <ErrorState error={trials.error} onRetry={trials.reload} compact />}
          {trials.data && (
            <>
              <ul className="divide-y divide-line/60">
                {trials.data.results.map((t) => (
                  <li key={t.nctId} className="py-3">
                    <a href={`/trials/?id=${t.nctId}`} className="text-[14.5px] text-soft hover:text-cyan leading-snug">{t.title}</a>
                    <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-muted">
                      <span className="font-mono text-cyan/90">{t.nctId}</span>
                      <Chip tone={statusTone(t.status)}>{prettyStatus(t.status)}</Chip>
                      <span>{phaseLabel(t.phases)}</span>
                      <span>updated {t.lastUpdate}</span>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-muted mt-3">Most recently updated recruiting interventional studies on ClinicalTrials.gov. Registration is not evidence of effectiveness.</p>
            </>
          )}
        </Panel>

        <div className="flex flex-col gap-6">
          <Panel>
            <PanelTitle>Explore</PanelTitle>
            <ul className="-mx-2">
              {SECTIONS.map((s) => (
                <li key={s.href}>
                  <a href={s.href} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-white/5">
                    <s.icon size={17} className="text-cyan" aria-hidden />
                    <span className="text-[14px] text-white">{s.title}</span>
                    <span className="text-xs text-muted ml-auto hidden sm:block">{s.text}</span>
                  </a>
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        <Panel>
          <PanelTitle>Recently viewed publications</PanelTitle>
          {viewedPubs.length ? (
            <ul className="space-y-2">
              {viewedPubs.map((e) => (
                <li key={e.id}><a href={e.href} className="text-[13.5px] text-soft hover:text-cyan line-clamp-2">{e.label}</a></li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">Publications you open appear here.</p>
          )}
        </Panel>
        <Panel>
          <PanelTitle>Recently explored diseases</PanelTitle>
          {diseases.length ? (
            <div className="flex flex-wrap gap-1.5">
              {diseases.map((e) => (
                <a key={e.id} href={e.href} className="rounded-full border border-line px-3 py-1 text-[13px] text-soft hover:border-cyan/60">{e.label}</a>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">Diseases you explore appear here. <a href="/diseases/" className="text-cyan hover:underline">Open the disease explorer</a>.</p>
          )}
        </Panel>
        <Panel>
          <PanelTitle aside={<a href="/workspace/" className="text-sm text-cyan hover:underline">Workspace</a>}>Saved research</PanelTitle>
          {w.saved.length ? (
            <ul className="space-y-2">
              {w.saved.slice(0, 5).map((s) => (
                <li key={s.pub.id}><a href={`/research/paper/?id=${encodeURIComponent(s.pub.id)}`} className="text-[13.5px] text-soft hover:text-cyan line-clamp-2">{s.pub.title}</a></li>
              ))}
            </ul>
          ) : (
            <Empty title="Nothing saved yet.">Use Save on any publication.</Empty>
          )}
        </Panel>
      </div>
    </>
  );
}
