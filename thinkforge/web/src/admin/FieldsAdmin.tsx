import { useState, type FormEvent } from 'react';
import { useToast } from '../components/Toast';
import { ErrorState, LoadingBlock } from '../components/ui';
import { api } from '../lib/api';
import { useApi } from '../lib/hooks';
import type { AdminCategory } from '../lib/types';
import { AdminHeader } from './AdminApp';

type Draft = { name: string; slug: string; description: string; sort_order: number };

function CategoryForm({
  initial,
  onSubmit,
  submitLabel,
  onCancel,
}: {
  initial: Draft;
  onSubmit: (d: Draft) => Promise<void>;
  submitLabel: string;
  onCancel?: () => void;
}) {
  const [d, setD] = useState(initial);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await onSubmit(d);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[1fr_1fr_2fr_5rem_auto] sm:items-end">
      <div>
        <label className="label">Name</label>
        <input className="field" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} required maxLength={80} />
      </div>
      <div>
        <label className="label">URL slug</label>
        <input
          className="field font-mono text-sm"
          value={d.slug}
          onChange={(e) => setD({ ...d, slug: e.target.value })}
          placeholder="auto"
          maxLength={64}
        />
      </div>
      <div>
        <label className="label">Description</label>
        <input className="field" value={d.description} onChange={(e) => setD({ ...d, description: e.target.value })} maxLength={500} />
      </div>
      <div>
        <label className="label">Order</label>
        <input
          className="field figures"
          type="number"
          min={0}
          value={d.sort_order}
          onChange={(e) => setD({ ...d, sort_order: Number(e.target.value) })}
        />
      </div>
      <div className="flex gap-2">
        <button className="btn btn-primary" disabled={busy || !d.name.trim()}>
          {submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn btn-quiet" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

export function FieldsAdmin() {
  const { data, error, reload } = useApi<{ items: AdminCategory[] }>('/api/admin/categories', { admin: true });
  const [editing, setEditing] = useState<number | null>(null);
  const toast = useToast();

  const body = (d: Draft) => ({
    name: d.name.trim(),
    slug: d.slug.trim() || undefined,
    description: d.description.trim(),
    sort_order: d.sort_order,
  });

  return (
    <>
      <AdminHeader title="Fields" description="Categories visitors can browse by. Add as many as you need." />
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data ? (
        <LoadingBlock lines={8} />
      ) : (
        <>
          <section className="panel mb-8 p-5">
            <h2 className="mb-4 text-sm font-medium">Add a field</h2>
            <CategoryForm
              key={data.items.length}
              initial={{ name: '', slug: '', description: '', sort_order: (data.items.at(-1)?.sort_order ?? 0) + 1 }}
              submitLabel="Add"
              onSubmit={async (d) => {
                try {
                  await api('/api/admin/categories', { method: 'POST', admin: true, body: body(d) });
                  toast(`Added ${d.name}`);
                  reload();
                } catch (e) {
                  toast((e as Error).message, 'error');
                }
              }}
            />
          </section>
          <ul className="divide-y divide-rule border-y border-rule">
            {data.items.map((c) => (
              <li key={c.id} className="py-4">
                {editing === c.id ? (
                  <CategoryForm
                    initial={{ name: c.name, slug: c.slug, description: c.description, sort_order: c.sort_order }}
                    submitLabel="Save"
                    onCancel={() => setEditing(null)}
                    onSubmit={async (d) => {
                      try {
                        await api(`/api/admin/categories/${c.id}`, { method: 'PUT', admin: true, body: body(d) });
                        toast('Field saved');
                        setEditing(null);
                        reload();
                      } catch (e) {
                        toast((e as Error).message, 'error');
                      }
                    }}
                  />
                ) : (
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="figures w-8 text-sm text-muted">{c.sort_order}</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-serif text-lg">{c.name}</p>
                      <p className="text-xs text-muted">
                        /{c.slug}. {c.description}
                      </p>
                    </div>
                    <span className="figures text-sm text-text-soft">{c.problems} problems</span>
                    <button className="btn btn-secondary btn-sm" onClick={() => setEditing(c.id)}>
                      Edit
                    </button>
                    <button
                      className="btn btn-danger btn-sm"
                      disabled={c.problems > 0}
                      title={c.problems > 0 ? 'Move its problems to another field first' : undefined}
                      onClick={async () => {
                        if (!window.confirm(`Delete the field “${c.name}”?`)) return;
                        try {
                          await api(`/api/admin/categories/${c.id}`, { method: 'DELETE', admin: true });
                          toast('Field deleted');
                          reload();
                        } catch (e) {
                          toast((e as Error).message, 'error');
                        }
                      }}
                    >
                      Delete
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
