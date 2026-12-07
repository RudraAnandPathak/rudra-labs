# Data storage

## D1 (server)
```sql
CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  data TEXT NOT NULL      -- full Project JSON
);
CREATE INDEX idx_projects_updated ON projects (updated_at DESC);
```
Projects are stored as one JSON document; queries only need id, name and recency. When users/auth arrive, add `owner_id` and a `users` table.

## Browser
`localStorage["circuitforge.v1"]` — `{ projects, activeId, recentComponents }` (Zustand persist, version 1).
`localStorage["circuitforge.calc"]` — remembered calculator inputs.

## Project JSON (schemaVersion 1)
See `src/types/project.ts`. Export files wrap it as `{ format: "circuitforge-project", exportedAt, project }`; import also accepts a bare project.
Instance props hold editable values (e.g. `resistance`, `closed`, `color`) and board GPIO states as `gpio:<pinId>` = `HIGH | LOW | INPUT`.
