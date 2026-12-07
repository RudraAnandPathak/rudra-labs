import { useRef, useState } from 'react';
import { useToast } from '../components/Toast';
import { EmptyState, ErrorState, LoadingBlock } from '../components/ui';
import { api, ApiError, assetUrl } from '../lib/api';
import { fmtDate } from '../lib/format';
import { useApi } from '../lib/hooks';
import type { Asset } from '../lib/types';
import { AdminHeader } from './AdminApp';

export function ImagesAdmin() {
  const { data, error, reload } = useApi<{ items: Asset[] }>('/api/admin/assets', { admin: true });
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const toast = useToast();

  async function upload(files: FileList) {
    setBusy(true);
    let ok = 0;
    for (const file of Array.from(files)) {
      try {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('alt', file.name.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' '));
        await api('/api/admin/assets', { method: 'POST', body: fd, admin: true });
        ok++;
      } catch (e) {
        toast(`${file.name}: ${(e as Error).message}`, 'error');
      }
    }
    if (ok) toast(`${ok} ${ok === 1 ? 'image' : 'images'} uploaded`);
    setBusy(false);
    if (fileRef.current) fileRef.current.value = '';
    reload();
  }

  async function remove(a: Asset, force = false) {
    try {
      await api(`/api/admin/assets/${a.id}${force ? '?force=1' : ''}`, { method: 'DELETE', admin: true });
      toast('Image deleted');
      reload();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'asset_in_use') {
        const titles = ((e.details as { problems: { title: string }[] }).problems ?? []).map((p) => p.title).join(', ');
        if (window.confirm(`This image is used in: ${titles}. Delete it anyway? Those problems will show a broken image.`))
          await remove(a, true);
      } else {
        toast((e as Error).message, 'error');
      }
    }
  }

  return (
    <>
      <AdminHeader
        title="Images"
        description="PNG, JPEG, GIF, WebP or SVG up to 5 MB, stored in R2. Files are checked by content, not by name."
      >
        <button className="btn btn-primary" onClick={() => fileRef.current?.click()} disabled={busy}>
          {busy ? 'Uploading…' : 'Upload images'}
        </button>
        <input
          ref={fileRef}
          type="file"
          multiple
          accept="image/png,image/jpeg,image/gif,image/webp,image/svg+xml"
          className="hidden"
          onChange={(e) => e.target.files && upload(e.target.files)}
        />
      </AdminHeader>
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data ? (
        <LoadingBlock lines={6} />
      ) : data.items.length === 0 ? (
        <EmptyState title="No images yet">Upload diagrams here, or use Image in the problem editor toolbar.</EmptyState>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {data.items.map((a) => (
            <li key={a.id} className="panel overflow-hidden">
              <div className="flex h-40 items-center justify-center bg-white p-3">
                <img src={assetUrl(a.r2_key)} alt={a.alt_text} loading="lazy" className="max-h-full max-w-full object-contain" />
              </div>
              <div className="space-y-2 p-4 text-xs">
                <p className="truncate text-sm text-text" title={a.original_name}>
                  {a.original_name}
                </p>
                <p className="text-muted">
                  {(a.size_bytes / 1024).toFixed(0)} KB, {a.content_type.replace('image/', '').toUpperCase()}, {fmtDate(a.created_at)}
                  {a.problem_id ? ', attached' : ''}
                </p>
                <div className="flex gap-2 pt-1">
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(a.markdown);
                        toast('Markdown copied. Paste it into a statement.');
                      } catch {
                        window.prompt('Copy this Markdown:', a.markdown);
                      }
                    }}
                  >
                    Copy Markdown
                  </button>
                  <button className="btn btn-danger btn-sm" onClick={() => remove(a)}>
                    Delete
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
