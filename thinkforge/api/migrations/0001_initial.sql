-- THINKFORGE initial schema
-- Applied with: wrangler d1 migrations apply thinkforge [--local|--remote]
-- All timestamps are ISO-8601 UTC strings produced by Date.prototype.toISOString(),
-- which sort correctly as text.

-- ---------------------------------------------------------------------------
-- Categories (extensible; seeded below)
-- ---------------------------------------------------------------------------
CREATE TABLE categories (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT    NOT NULL UNIQUE CHECK (length(slug) BETWEEN 1 AND 64),
  name        TEXT    NOT NULL UNIQUE COLLATE NOCASE CHECK (length(name) BETWEEN 1 AND 80),
  description TEXT    NOT NULL DEFAULT '' CHECK (length(description) <= 500),
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT    NOT NULL
);

-- ---------------------------------------------------------------------------
-- Problems. `id` is the internal key (AUTOINCREMENT => never reused).
-- `number` is the permanent public number (#0001...), assigned the first time a
-- problem is published or scheduled, from problem_number_registry.
-- ---------------------------------------------------------------------------
CREATE TABLE problems (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  number        INTEGER UNIQUE,
  title         TEXT    NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  statement     TEXT    NOT NULL CHECK (length(statement) BETWEEN 1 AND 50000),
  category_id   INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  difficulty    INTEGER NOT NULL CHECK (difficulty BETWEEN 1 AND 5),
  question_type TEXT    NOT NULL CHECK (question_type IN ('mcq', 'numerical')),
  -- Public MCQ options: JSON array of {"key":"A","text":"..."}; NULL for numerical.
  options_json  TEXT,
  explanation   TEXT    NOT NULL DEFAULT '' CHECK (length(explanation) <= 100000),
  status        TEXT    NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  -- When status = 'published': visible once published_at <= now (future = scheduled).
  published_at  TEXT,
  featured      INTEGER NOT NULL DEFAULT 0 CHECK (featured IN (0, 1)),
  -- Denormalised counters, updated in the same transaction as each submission.
  attempts      INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  correct       INTEGER NOT NULL DEFAULT 0 CHECK (correct >= 0),
  created_at    TEXT    NOT NULL,
  updated_at    TEXT    NOT NULL
);

CREATE INDEX idx_problems_visibility ON problems (status, published_at);
CREATE INDEX idx_problems_category   ON problems (category_id, status);
CREATE INDEX idx_problems_difficulty ON problems (difficulty, status);
CREATE INDEX idx_problems_featured   ON problems (featured, status);

-- Number registry: AUTOINCREMENT guarantees a number is never handed out twice,
-- and rows are intentionally kept when a problem is deleted (the number is retired).
CREATE TABLE problem_number_registry (
  number      INTEGER PRIMARY KEY AUTOINCREMENT,
  problem_id  INTEGER NOT NULL UNIQUE,
  assigned_at TEXT    NOT NULL
);

-- Answer keys live in their own table so that no public query can select them by accident.
CREATE TABLE answer_keys (
  problem_id     INTEGER PRIMARY KEY REFERENCES problems(id) ON DELETE CASCADE,
  correct_option TEXT CHECK (correct_option IS NULL OR correct_option IN ('A','B','C','D','E')),
  numeric_value  TEXT,
  tolerance_mode TEXT CHECK (tolerance_mode IS NULL OR tolerance_mode IN ('exact', 'absolute', 'relative')),
  tolerance      REAL CHECK (tolerance IS NULL OR tolerance >= 0),
  updated_at     TEXT NOT NULL,
  CHECK (correct_option IS NOT NULL OR numeric_value IS NOT NULL)
);

-- ---------------------------------------------------------------------------
-- Anonymous participants: a random id + secret held by the browser.
-- Only a SHA-256 hash of the secret is stored. No personal data.
-- ---------------------------------------------------------------------------
CREATE TABLE anonymous_participants (
  id                  TEXT    PRIMARY KEY,
  token_hash          TEXT    NOT NULL,
  handle              TEXT    NOT NULL UNIQUE COLLATE NOCASE CHECK (length(handle) BETWEEN 3 AND 24),
  show_on_leaderboard INTEGER NOT NULL DEFAULT 1 CHECK (show_on_leaderboard IN (0, 1)),
  created_at          TEXT    NOT NULL,
  last_seen_at        TEXT    NOT NULL
);

-- ---------------------------------------------------------------------------
-- Submissions: one per participant per problem (answers are revealed after).
-- ---------------------------------------------------------------------------
CREATE TABLE submissions (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  problem_id     INTEGER NOT NULL REFERENCES problems(id) ON DELETE CASCADE,
  participant_id TEXT    NOT NULL REFERENCES anonymous_participants(id) ON DELETE CASCADE,
  answer         TEXT    NOT NULL CHECK (length(answer) BETWEEN 1 AND 64),
  is_correct     INTEGER NOT NULL CHECK (is_correct IN (0, 1)),
  created_at     TEXT    NOT NULL,
  UNIQUE (problem_id, participant_id)
);

CREATE INDEX idx_submissions_participant ON submissions (participant_id, is_correct);
CREATE INDEX idx_submissions_problem_time ON submissions (problem_id, created_at);
CREATE INDEX idx_submissions_time        ON submissions (created_at);

-- ---------------------------------------------------------------------------
-- Daily challenges: one row per calendar date (in the configured day offset).
-- ---------------------------------------------------------------------------
CREATE TABLE daily_challenges (
  challenge_date TEXT    PRIMARY KEY CHECK (challenge_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  problem_id     INTEGER NOT NULL REFERENCES problems(id) ON DELETE CASCADE,
  source         TEXT    NOT NULL CHECK (source IN ('auto', 'override')),
  created_at     TEXT    NOT NULL
);

CREATE INDEX idx_daily_problem ON daily_challenges (problem_id);

-- ---------------------------------------------------------------------------
-- Publisher settings (key/value)
-- ---------------------------------------------------------------------------
CREATE TABLE publisher_settings (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Uploaded assets (objects stored in R2)
-- ---------------------------------------------------------------------------
CREATE TABLE uploaded_assets (
  id            TEXT    PRIMARY KEY,
  r2_key        TEXT    NOT NULL UNIQUE,
  original_name TEXT    NOT NULL CHECK (length(original_name) <= 255),
  content_type  TEXT    NOT NULL CHECK (content_type IN ('image/png','image/jpeg','image/gif','image/webp','image/svg+xml')),
  size_bytes    INTEGER NOT NULL CHECK (size_bytes > 0),
  sha256        TEXT    NOT NULL,
  alt_text      TEXT    NOT NULL DEFAULT '' CHECK (length(alt_text) <= 300),
  problem_id    INTEGER REFERENCES problems(id) ON DELETE SET NULL,
  created_at    TEXT    NOT NULL
);

CREATE INDEX idx_assets_problem ON uploaded_assets (problem_id);

-- ---------------------------------------------------------------------------
-- Fixed-window rate limit counters (keys contain only HMAC'd identifiers)
-- ---------------------------------------------------------------------------
CREATE TABLE rate_limits (
  key          TEXT    PRIMARY KEY,
  window_start INTEGER NOT NULL,
  count        INTEGER NOT NULL
);

-- ---------------------------------------------------------------------------
-- Seed data: initial categories and default settings
-- ---------------------------------------------------------------------------
INSERT INTO categories (slug, name, description, sort_order, created_at) VALUES
  ('mathematics',            'Mathematics',               'General mathematical reasoning across fields.',            1,  strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('number-theory',          'Number Theory',             'Primes, divisibility, congruences and Diophantine problems.', 2,  strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('algebra',                'Algebra',                   'Equations, polynomials, inequalities and structures.',     3,  strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('geometry',               'Geometry',                  'Euclidean, coordinate and combinatorial geometry.',        4,  strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('physics',                'Physics',                   'Mechanics, fields, waves and estimation.',                 5,  strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('computer-science',       'Computer Science',          'Algorithms, complexity and data structures.',              6,  strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('programming-logic',      'Programming Logic',         'Tracing, invariants and reasoning about code.',            7,  strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('logical-reasoning',      'Logical Reasoning',         'Deduction, puzzles and formal logic.',                     8,  strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('probability-statistics', 'Probability and Statistics','Chance, expectation, distributions and inference.',        9,  strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('scientific-thinking',    'Scientific Thinking',       'Models, evidence, estimation and experimental design.',    10, strftime('%Y-%m-%dT%H:%M:%fZ','now'));

INSERT INTO publisher_settings (key, value, updated_at) VALUES
  ('session_epoch',             '1',  strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('daily_auto_rotation',       '1',  strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('daily_repeat_window_days',  '90', strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('daily_utc_offset_minutes',  '0',  strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('submissions_open',          '1',  strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('leaderboard_enabled',       '1',  strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('site_announcement',         '',   strftime('%Y-%m-%dT%H:%M:%fZ','now'));
