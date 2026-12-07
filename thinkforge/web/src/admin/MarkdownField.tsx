import { useRef, useState } from 'react';
import { useToast } from '../components/Toast';
import { api } from '../lib/api';
import type { Asset } from '../lib/types';

type Props = {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  rows?: number;
  hint?: string;
  error?: string;
  allowImages?: boolean;
  onUploaded?: (a: Asset) => void;
  compact?: boolean;
};

/** Plain-text Markdown editor with a small toolbar for formatting, LaTeX and image upload. */
export function MarkdownField({ id, label, value, onChange, rows = 8, hint, error, allowImages = true, onUploaded, compact }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const toast = useToast();

  function wrap(before: string, after = before, placeholder = '') {
    const el = ref.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e } = el;
    const selected = value.slice(s, e) || placeholder;
    const next = value.slice(0, s) + before + selected + after + value.slice(e);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s + before.length, s + before.length + selected.length);
    });
  }

  function insert(text: string) {
    const el = ref.current;
    const pos = el ? el.selectionStart : value.length;
    const next = value.slice(0, pos) + text + value.slice(pos);
    onChange(next);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(pos + text.length, pos + text.length);
    });
  }

  async function upload(file: File) {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('alt', file.name.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' '));
      const { asset } = await api<{ asset: Asset }>('/api/admin/assets', { method: 'POST', body: fd, admin: true });
      insert(`\n${asset.markdown}\n`);
      onUploaded?.(asset);
      toast('Image uploaded');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  const tools: [string, string, () => void][] = [
    ['Bold', 'B', () => wrap('**', '**', 'bold')],
    ['Italic', 'I', () => wrap('*', '*', 'italic')],
    ['Inline maths', '$x$', () => wrap('$', '$', 'x^2')],
    ['Display maths', '$$', () => wrap('\n$$\n', '\n$$\n', '\\sum_{k=1}^{n} k = \\frac{n(n+1)}{2}')],
    ['Code', '</>', () => wrap('`', '`', 'code')],
    ['List', '•', () => insert('\n- ')],
  ];

  return (
    <div>
      <div className="mb-1.5 flex items-end justify-between gap-3">
        <label htmlFor={id} className="label mb-0">
          {label}
        </label>
        <div className="flex flex-wrap items-center gap-0.5" role="toolbar" aria-label={`${label} formatting`}>
          {tools.map(([title, glyph, fn]) => (
            <button
              key={title}
              type="button"
              title={title}
              aria-label={title}
              onClick={fn}
              className="rounded px-2 py-1 font-mono text-xs text-text-soft hover:bg-surface-hover hover:text-text"
            >
              {glyph}
            </button>
          ))}
          {allowImages && (
            <>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="rounded px-2 py-1 text-xs text-text-soft hover:bg-surface-hover hover:text-text"
                title="Upload and insert an image"
              >
                {uploading ? 'Uploading…' : 'Image'}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/gif,image/webp,image/svg+xml"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
              />
            </>
          )}
        </div>
      </div>
      <textarea
        ref={ref}
        id={id}
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'b') {
            e.preventDefault();
            wrap('**', '**', 'bold');
          } else if ((e.metaKey || e.ctrlKey) && e.key === 'i') {
            e.preventDefault();
            wrap('*', '*', 'italic');
          } else if ((e.metaKey || e.ctrlKey) && e.key === 'm') {
            e.preventDefault();
            wrap('$', '$', 'x');
          }
        }}
        className={`field font-mono leading-relaxed ${compact ? 'text-[0.8125rem]' : 'text-[0.875rem]'}`}
        aria-invalid={!!error}
        aria-describedby={`${id}-hint`}
        spellCheck
      />
      <p id={`${id}-hint`} className={`mt-1 text-xs ${error ? 'text-bad' : 'text-muted'}`}>
        {error ?? hint ?? 'Markdown with LaTeX: $inline$ and $$display$$. Ctrl/Cmd+M inserts inline maths.'}
      </p>
    </div>
  );
}
