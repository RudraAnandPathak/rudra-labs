-- CircuitForge D1 schema (v1). Apply with:
--   npx wrangler d1 execute circuitforge --remote --file=db/schema.sql
CREATE TABLE IF NOT EXISTS projects (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  updated_at  INTEGER NOT NULL,
  data        TEXT NOT NULL            -- full Project JSON (src/types/project.ts)
);
CREATE INDEX IF NOT EXISTS idx_projects_updated ON projects (updated_at DESC);
