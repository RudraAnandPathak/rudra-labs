"use client";
import type { ReactNode } from "react";

/**
 * Minimal, safe Markdown renderer for AI answers: paragraphs, headings (#), bullet/numbered lists and **bold**.
 * Never injects HTML. Citation labels like [P2] or [D1.3] are turned into links via `cite`.
 */
export function SafeMarkdown({ text, cite }: { text: string; cite?: (label: string) => { href?: string; title?: string } | null }) {
  const lines = text.replace(/\r/g, "").split("\n");
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let para: string[] = [];
  const flushPara = () => {
    if (para.length) blocks.push(<p key={blocks.length} className="mb-3 last:mb-0">{inline(para.join(" "), cite)}</p>);
    para = [];
  };
  const flushList = () => {
    if (list) {
      const items = list.items.map((it, i) => <li key={i}>{inline(it, cite)}</li>);
      blocks.push(
        list.ordered ? (
          <ol key={blocks.length} className="list-decimal pl-5 mb-3 space-y-1">{items}</ol>
        ) : (
          <ul key={blocks.length} className="list-disc pl-5 mb-3 space-y-1 marker:text-violet/70">{items}</ul>
        ),
      );
    }
    list = null;
  };
  for (const raw of lines) {
    const line = raw.trimEnd();
    const h = line.match(/^#{1,4}\s+(.*)$/);
    const b = line.match(/^\s*[-*•]\s+(.*)$/);
    const o = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (!line.trim()) {
      flushPara();
      flushList();
    } else if (h) {
      flushPara();
      flushList();
      blocks.push(<h4 key={blocks.length} className="text-white font-medium mt-3 mb-1.5">{inline(h[1], cite)}</h4>);
    } else if (b || o) {
      flushPara();
      const ordered = !!o;
      if (!list || list.ordered !== ordered) {
        flushList();
        list = { ordered, items: [] };
      }
      list.items.push((b ?? o)![1]);
    } else {
      flushList();
      para.push(line.trim());
    }
  }
  flushPara();
  flushList();
  return <>{blocks}</>;
}

function inline(s: string, cite?: (label: string) => { href?: string; title?: string } | null): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|\[[PD]\d+(?:\.\d+)?\])/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith("**")) out.push(<strong key={k++} className="text-white font-medium">{tok.slice(2, -2)}</strong>);
    else {
      const label = tok.slice(1, -1);
      const c = cite?.(label);
      out.push(
        c?.href ? (
          <a key={k++} href={c.href} title={c.title} target={c.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="font-mono text-[11.5px] text-cyan bg-cyan/10 rounded px-1 py-px mx-0.5 hover:bg-cyan/20 no-underline">
            {label}
          </a>
        ) : (
          <span key={k++} title={c?.title} className="font-mono text-[11.5px] text-cyan bg-cyan/10 rounded px-1 py-px mx-0.5">
            {label}
          </span>
        ),
      );
    }
    last = m.index + tok.length;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}
