-- Rate-limit bookkeeping for /api/chat. Stores only a salted hash, never an IP address or message text.
CREATE TABLE IF NOT EXISTS chat_usage (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ip_hash    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_chat_created ON chat_usage(created_at);
CREATE INDEX IF NOT EXISTS idx_chat_iphash ON chat_usage(ip_hash, created_at);
