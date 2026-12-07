-- EduRoute 1.3: featured university collection, normalized profile facts (history kept per academic year),
-- programme details with published curriculum, campus places, and cited reference exchange rates.
CREATE TABLE featured_universities (
  university_id TEXT PRIMARY KEY REFERENCES universities(id),
  region TEXT NOT NULL,
  position INTEGER NOT NULL,
  level TEXT NOT NULL CHECK (level IN ('flagship','featured')),
  note TEXT,
  summary TEXT
);
CREATE TABLE profile_facts (
  id TEXT PRIMARY KEY,
  university_id TEXT NOT NULL REFERENCES universities(id),
  program_id TEXT REFERENCES programs(id),
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  academic_year TEXT,
  source_id TEXT NOT NULL REFERENCES sources(id),
  accessed_on TEXT NOT NULL,
  UNIQUE (university_id, program_id, category, title, academic_year)
);
CREATE INDEX idx_facts_university ON profile_facts(university_id, category);
CREATE TABLE program_details (
  program_id TEXT PRIMARY KEY REFERENCES programs(id),
  duration TEXT,
  school TEXT,
  overview TEXT,
  entry_summary TEXT,
  careers_json TEXT,
  curriculum_json TEXT,
  academic_year TEXT,
  source_id TEXT NOT NULL REFERENCES sources(id),
  accessed_on TEXT NOT NULL
);
CREATE TABLE campus_places (
  id TEXT PRIMARY KEY,
  university_id TEXT NOT NULL REFERENCES universities(id),
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  description TEXT,
  source_id TEXT NOT NULL REFERENCES sources(id)
);
CREATE INDEX idx_places_university ON campus_places(university_id);
CREATE TABLE reference_rates (
  id TEXT PRIMARY KEY,
  base TEXT NOT NULL,
  quote TEXT NOT NULL,
  rate REAL NOT NULL,
  as_of TEXT NOT NULL,
  method TEXT NOT NULL,
  source_id TEXT NOT NULL REFERENCES sources(id)
);
