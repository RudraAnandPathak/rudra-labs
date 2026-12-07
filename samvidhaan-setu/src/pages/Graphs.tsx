import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '../lib/data';
import type { Constitution, Judgment } from '../lib/types';
import { ForceGraph, type GLink, type GNode } from '../components/ForceGraph';
import { Loading, Notice, Page } from '../components/ui';

export function VisualizerPage() {
  const { data, error } = useData<Constitution>('constitution');
  const nav = useNavigate();
  const js = useData<{ judgments: Judgment[] }>('judgments');
  const ex = useData<{ items: Record<string, { related: string[] }> }>('explanations');
  const [focus, setFocus] = useState('21');
  const [mode, setMode] = useState<'ego' | 'part3'>('ego');
  const { nodes, links } = useMemo(() => {
    const ns = new Map<string, GNode>(); const ls: GLink[] = [];
    if (!data) return { nodes: [] as GNode[], links: ls };
    const add = (no: string, group = 'article', r = 7) => { const a = data.articles[no]; if (a && !ns.has(no)) ns.set(no, { id: no, label: no, group, r, href: `/constitution/article/${no}` }); };
    if (mode === 'part3') {
      const arts = data.parts.find((p) => p.id === 'III')?.articles ?? [];
      for (const n of arts) add(n);
      for (const n of arts) for (const r of data.articles[n]?.refs ?? []) { add(r, 'other', 5); ls.push({ source: n, target: r }); }
    } else {
      const a = data.articles[focus];
      if (a) {
        add(focus, 'focus', 13);
        const rel = [...new Set([...(a.refs ?? []), ...(ex.data?.items[focus]?.related ?? [])])].filter((r) => r !== focus);
        for (const r of rel) { add(r, 'article', 8); ls.push({ source: focus, target: r }); }
        for (const r of (a.citedBy ?? []).slice(0, 30)) { add(r, 'other', 7); ls.push({ source: r, target: focus }); }
        for (const j of (js.data?.judgments ?? []).filter((x) => x.articles.includes(focus))) { ns.set(j.id, { id: j.id, label: j.name.split(' v.')[0].slice(0, 22), group: 'case', r: 8, href: `/judgments/${j.id}` }); ls.push({ source: j.id, target: focus }); }
      }
    }
    return { nodes: [...ns.values()], links: ls };
  }, [data, focus, mode, js.data, ex.data]);
  if (!data) return <Page title="Constitution Visualizer"><Loading error={error} /></Page>;
  const a = data.articles[focus];
  return (
    <Page title="Constitution Visualizer" lead="Articles that refer to each other. Click a node to open the Article. Scroll or pinch to zoom, drag to pan.">
      <div className="row">
        <div><label htmlFor="vm">View</label><select id="vm" value={mode} onChange={(e) => setMode(e.target.value as 'ego' | 'part3')}><option value="ego">One Article and its links</option><option value="part3">Part III (Fundamental Rights)</option></select></div>
        {mode === 'ego' && <div><label htmlFor="vf">Article</label><input id="vf" value={focus} onChange={(e) => setFocus(e.target.value.toUpperCase())} size={6} /></div>}
      </div>
      {mode === 'ego' && !a ? <p className="error">No Article “{focus}” in the dataset.</p> : <ForceGraph nodes={nodes} links={links} label="Graph of Articles and the Articles they refer to" onOpen={(n) => nav(n.href ?? '/')} />}
      <p className="muted">Links are derived from the words “article N” in the text, so they show cross-references, not legal hierarchy. Arrows are not drawn. Orange is the focus Article, navy are related Articles, grey are Articles that mention it and green are curated judgments.</p>
      {mode === 'ego' && a && <Notice><b>Text version:</b> Article {focus} refers to {(a.refs ?? []).join(', ') || 'no other Articles'}; it is referred to by {(a.citedBy ?? []).join(', ') || 'none'}.</Notice>}
    </Page>
  );
}

export function ResearchPage() {
  const js = useData<{ judgments: Judgment[] }>('judgments');
  const nav = useNavigate();
  const { nodes, links } = useMemo(() => {
    const ns = new Map<string, GNode>(); const ls: GLink[] = [];
    for (const j of js.data?.judgments ?? []) {
      ns.set(j.id, { id: j.id, label: j.name.split(' v.')[0].slice(0, 22), group: 'case', r: 8, href: `/judgments/${j.id}` });
      for (const a of j.articles) { if (!ns.has('a' + a)) ns.set('a' + a, { id: 'a' + a, label: 'Art. ' + a, group: 'article', r: 7, href: `/constitution/article/${a}` }); ls.push({ source: j.id, target: 'a' + a }); }
    }
    return { nodes: [...ns.values()], links: ls };
  }, [js.data]);
  if (!js.data) return <Page title="Legal Research Explorer"><Loading error={js.error} /></Page>;
  return (
    <Page title="Legal Research Explorer" lead="Judgments (green) connected to the Articles (navy) they interpret. Articles in the middle with many cases are the most litigated in this curated set.">
      <ForceGraph nodes={nodes} links={links} label="Graph linking judgments to Articles" onOpen={(n) => nav(n.href ?? '/')} />
      <p className="muted">The curated set is not exhaustive, so density reflects selection as well as importance.</p>
    </Page>
  );
}
