import Database from "better-sqlite3";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

/** Minimal D1Database adapter over better-sqlite3, enough for EduRoute's bound-parameter queries. */
export function createD1(): D1Database {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  const stmt = (sql: string, params: unknown[] = []) => ({
    bind: (...p: unknown[]) => stmt(sql, p),
    all: async <T>() => ({ results: db.prepare(sql).all(...params) as T[], success: true, meta: {} }),
    first: async <T>() => (db.prepare(sql).get(...params) as T | undefined) ?? null,
    run: async () => { const r = db.prepare(sql).run(...params); return { success: true, meta: { changes: r.changes } }; },
  });
  (db as any).__d1 = { prepare: (sql: string) => stmt(sql), exec: async (sql: string) => { db.exec(sql); return { count: 1, duration: 0 }; }, raw: db };
  return (db as any).__d1 as D1Database;
}
export function migratedD1(): D1Database {
  const d1 = createD1(); const raw = (d1 as any).raw as Database.Database;
  const dir = join(process.cwd(), "migrations");
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) raw.exec(readFileSync(join(dir, f), "utf8"));
  raw.exec(readFileSync(join(process.cwd(), "db", "seed.sql"), "utf8"));
  return d1;
}
export function loadStaticDataset() { return JSON.parse(readFileSync(join(process.cwd(), "public", "data", "dataset.json"), "utf8")); }
