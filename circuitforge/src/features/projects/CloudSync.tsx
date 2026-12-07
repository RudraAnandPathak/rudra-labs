import { useEffect, useState } from 'react';
import { CloudUpload, CloudDownload, RefreshCw } from 'lucide-react';
import { health, listRemote, pushRemote, type Health } from '../../lib/api';
import { useProjects } from '../../store/projects';
import { Button, toast, Tag } from '../../components/ui';
import { projectSchema } from '../../lib/validate';
import type { Project } from '../../types/project';

export function CloudSync() {
  const [h, setH] = useState<Health | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const projects = useProjects((s) => s.projects);

  const check = () => { setH(undefined); health().then(setH); };
  useEffect(() => { check(); }, []);

  const push = async () => {
    setBusy(true);
    try { for (const p of Object.values(projects)) await pushRemote(p); toast('ok', `Uploaded ${Object.keys(projects).length} project(s).`); }
    catch (e) { toast('err', `Upload failed: ${(e as Error).message}`); }
    setBusy(false);
  };
  const pull = async () => {
    setBusy(true);
    try {
      const { projects: remote } = await listRemote();
      let added = 0;
      useProjects.setState((s) => {
        const next = { ...s.projects };
        for (const r of remote) {
          if (!projectSchema.safeParse(r).success) continue;
          if (!next[r.id] || next[r.id].updatedAt < r.updatedAt) { next[r.id] = r as Project; added++; }
        }
        return { projects: next };
      });
      toast('ok', `${added} project(s) updated from the server.`);
    } catch (e) { toast('err', `Download failed: ${(e as Error).message}`); }
    setBusy(false);
  };

  if (h === undefined) return <p className="text-[13px] text-dim">Checking for the CircuitForge server…</p>;
  if (!h?.db) return (
    <div className="flex flex-wrap items-center gap-3 text-[13px] text-dim">
      <Tag>Local only</Tag>
      <span className="flex-1">No CircuitForge server with a database is reachable from this page, so projects live in this browser only. Deploying the included Cloudflare Pages Functions with a D1 database enables sync. Export important projects as JSON meanwhile.</span>
      <Button size="sm" variant="ghost" onClick={check}><RefreshCw size={14} />Retry</Button>
    </div>
  );
  return (
    <div className="flex flex-wrap items-center gap-2 text-[13px]">
      <Tag tone="ok">Server connected</Tag>
      <span className="mr-auto text-dim">Upload keeps the newest copy of each project on the server.</span>
      <Button size="sm" disabled={busy} onClick={push}><CloudUpload size={14} />Upload all</Button>
      <Button size="sm" disabled={busy} onClick={pull}><CloudDownload size={14} />Download</Button>
    </div>
  );
}
