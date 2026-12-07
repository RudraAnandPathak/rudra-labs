-- Short-lived cache of public mandi price responses, so a brief outage of the upstream service can still show the last prices
-- (always with their original date and fetch time). Public market data only. No personal data.
CREATE TABLE IF NOT EXISTS market_cache (
  cache_key TEXT PRIMARY KEY,
  fetched_at INTEGER NOT NULL,
  payload TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_market_cache_fetched ON market_cache (fetched_at);
