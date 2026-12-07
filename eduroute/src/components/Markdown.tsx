import { Fragment, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/** Renders markdown from the counselor. Raw HTML is not enabled. [S1] tags become superscript links to the source list. */
export function Markdown({ text, onRef }: { text: string; onRef?: (ref: string) => void }) {
  const withRefs = (children: ReactNode): ReactNode => {
    const walk = (node: ReactNode): ReactNode => {
      if (typeof node !== "string") return node;
      const parts = node.split(/(\[S\d+(?:\s*,\s*S\d+)*\])/g);
      return parts.map((p, i) => {
        const m = p.match(/^\[(S\d+(?:\s*,\s*S\d+)*)\]$/);
        if (!m) return <Fragment key={i}>{p}</Fragment>;
        return <sup key={i} className="ml-0.5 space-x-0.5">{m[1].split(/\s*,\s*/).map((r) => <button key={r} type="button" className="rounded bg-violet-soft px-1 text-[.7rem] font-semibold text-violet hover:bg-violet hover:text-white" onClick={() => onRef?.(r)} aria-label={`Source ${r.slice(1)}`}>{r.slice(1)}</button>)}</sup>;
      });
    };
    return Array.isArray(children) ? children.map((c, i) => <Fragment key={i}>{walk(c)}</Fragment>) : walk(children);
  };
  return (
    <div className="prose-md">
      <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml components={{
        p: ({ children }) => <p>{withRefs(children)}</p>, li: ({ children }) => <li>{withRefs(children)}</li>,
        a: ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>,
      }}>{text}</ReactMarkdown>
    </div>
  );
}
