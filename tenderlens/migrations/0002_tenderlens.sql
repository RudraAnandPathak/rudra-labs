-- TenderLens schema. No accounts: a workspace is the SHA-256 of a random key the browser keeps; the key itself is never stored.
CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id),
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('pdf','docx','txt')),
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  sha256 TEXT NOT NULL,
  file_key TEXT NOT NULL,            -- R2 key of the original upload
  text_key TEXT NOT NULL,            -- R2 key of the extracted pages JSON
  page_count INTEGER NOT NULL DEFAULT 0,
  char_count INTEGER NOT NULL DEFAULT 0,
  processing TEXT NOT NULL DEFAULT 'uploaded' CHECK (processing IN ('uploaded','analysed','failed')),
  analysis_mode TEXT,                -- 'rules' or 'rules+gemini'
  analysis_json TEXT,                -- full analysis (see lib/core/types.ts)
  analysed_at TEXT,
  title TEXT,                        -- denormalised for search, sort and the library
  reference_no TEXT,
  authority TEXT,
  est_value REAL,
  emd_amount REAL,
  deadline TEXT,                     -- ISO 8601, only when the tender states one
  tender_status TEXT NOT NULL DEFAULT 'new' CHECK (tender_status IN ('new','reviewing','preparing','submitted','won','lost','no_bid','archived')),
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_documents_ws ON documents (workspace_id, deleted_at, created_at);
CREATE INDEX IF NOT EXISTS idx_documents_hash ON documents (workspace_id, sha256);

CREATE TABLE IF NOT EXISTS checklist_items (
  id TEXT NOT NULL,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  workspace_id TEXT NOT NULL,
  category TEXT NOT NULL,
  text TEXT NOT NULL,
  source_ref TEXT,
  done INTEGER NOT NULL DEFAULT 0,
  custom INTEGER NOT NULL DEFAULT 0,
  position INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (document_id, id)
);

CREATE TABLE IF NOT EXISTS profiles (
  workspace_id TEXT PRIMARY KEY,
  profile_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS activity (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  document_id TEXT,
  type TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_activity_ws ON activity (workspace_id, created_at);

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  workspace_id TEXT NOT NULL,
  format TEXT NOT NULL CHECK (format IN ('pdf','docx','csv')),
  file_key TEXT NOT NULL,
  size INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_reports_doc ON reports (document_id, created_at);
