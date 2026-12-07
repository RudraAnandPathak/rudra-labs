import { memo } from 'react';
import ReactMarkdown, { defaultUrlTransform, type Components } from 'react-markdown';
import rehypeKatex from 'rehype-katex';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import { assetUrl } from '../lib/api';

/**
 * Markdown + KaTeX renderer used for statements, options, explanations and previews.
 * Raw HTML is never rendered (react-markdown default), which is the main XSS barrier.
 * Images may reference uploaded assets as `asset://uploads/...`.
 */
function transformUrl(url: string): string {
  if (url.startsWith('asset://')) {
    const key = url.slice('asset://'.length);
    return /^uploads\/[\w/.-]+$/.test(key) ? assetUrl(key) : '';
  }
  return defaultUrlTransform(url);
}

const components: Components = {
  a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer nofollow" />,
  img: ({ node: _node, alt, ...props }) => <img {...props} alt={alt ?? ''} loading="lazy" decoding="async" referrerPolicy="no-referrer" />,
};

type Props = { children: string; className?: string; inline?: boolean };

function MarkdownImpl({ children, className = '', inline = false }: Props) {
  return (
    <div className={`${inline ? 'prose-inline' : ''} ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: 'ignore', trust: false, maxExpand: 500 }]]}
        urlTransform={transformUrl}
        components={components}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}

export const Markdown = memo(MarkdownImpl);
