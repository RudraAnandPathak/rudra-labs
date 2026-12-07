import { z } from "zod";
import { handle, json, readBody, methodNotAllowed } from "../../_lib/http";
import { workspace } from "../../_lib/auth";

const Body = z.object({ confirm: z.literal("DELETE ALL") });

/** Deletes every tender, file, report, checklist, profile and activity row of this workspace. Requires the exact confirmation text. */
export const onRequestDelete = handle(async ({ request, env }) => {
  const c = await workspace(request, env);
  await readBody(request, Body, 1000);
  let cursor: string | undefined;
  do {
    const l = await c.bucket.list({ prefix: `${c.ws}/`, cursor, limit: 500 });
    if (l.objects.length) await c.bucket.delete(l.objects.map((o) => o.key));
    cursor = l.truncated ? l.cursor : undefined;
  } while (cursor);
  await c.db.batch(["checklist_items", "reports", "activity", "documents", "profiles"].map((t) => c.db.prepare(`DELETE FROM ${t} WHERE workspace_id = ?`).bind(c.ws)));
  await c.db.prepare("DELETE FROM workspaces WHERE id = ?").bind(c.ws).run();
  return json({ ok: true });
});
export const onRequest = () => methodNotAllowed("DELETE");
