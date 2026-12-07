-- Reserved for optional device sync. EduRoute 1.0 has no accounts and keeps profile,
-- saved universities and applications in the browser (localStorage). These tables are
-- created so a future sync feature does not need a breaking migration. Nothing reads or writes them in 1.0.
CREATE TABLE user_profiles (
  client_id TEXT PRIMARY KEY,
  profile_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE saved_universities (
  client_id TEXT NOT NULL,
  university_id TEXT NOT NULL REFERENCES universities(id),
  saved_at TEXT NOT NULL,
  PRIMARY KEY (client_id, university_id)
);
CREATE TABLE applications (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  university_id TEXT NOT NULL REFERENCES universities(id),
  status TEXT NOT NULL,
  data_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
