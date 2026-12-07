-- SynBioX D1 schema, migration 0001
-- No user accounts: tables hold shared caches, rate-limit counters and uploaded-document text.

CREATE TABLE IF NOT EXISTS api_cache (
  cache_key   TEXT PRIMARY KEY,
  value       TEXT NOT NULL,
  source      TEXT,
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_api_cache_expires ON api_cache (expires_at);

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket       TEXT PRIMARY KEY,   -- "<route-group>:<client-hash>:<window>"
  count        INTEGER NOT NULL,
  window_start INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rate_limits_window ON rate_limits (window_start);

CREATE TABLE IF NOT EXISTS documents (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  mime         TEXT NOT NULL,
  size_bytes   INTEGER NOT NULL,
  sha256       TEXT NOT NULL,
  r2_key       TEXT,
  char_count   INTEGER NOT NULL,
  chunk_count  INTEGER NOT NULL,
  created_at   INTEGER NOT NULL,
  expires_at   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_documents_expires ON documents (expires_at);

CREATE TABLE IF NOT EXISTS document_chunks (
  document_id  TEXT NOT NULL,
  idx          INTEGER NOT NULL,
  text         TEXT NOT NULL,
  PRIMARY KEY (document_id, idx),
  FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
);
