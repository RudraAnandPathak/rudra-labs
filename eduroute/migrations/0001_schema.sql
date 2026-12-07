-- EduRoute schema v1. All facts carry a source_id; unknown values are NULL, never guessed.
CREATE TABLE sources (
  id TEXT PRIMARY KEY,
  organization TEXT NOT NULL,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('official','reference')),
  verified_on TEXT NOT NULL,
  confidence TEXT NOT NULL CHECK (confidence IN ('high','medium','low')),
  note TEXT
);

CREATE TABLE universities (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  country_code TEXT NOT NULL,
  country TEXT NOT NULL,
  city TEXT,
  website TEXT,
  established INTEGER,
  type TEXT CHECK (type IS NULL OR type IN ('public','private')),
  lat REAL,
  lng REAL,
  wikidata_id TEXT,
  base_source_id TEXT NOT NULL REFERENCES sources(id),
  campus_info TEXT
);
CREATE INDEX idx_universities_country ON universities(country_code);
CREATE INDEX idx_universities_name ON universities(name);

CREATE TABLE programs (
  id TEXT PRIMARY KEY,
  university_id TEXT NOT NULL REFERENCES universities(id),
  name TEXT NOT NULL,
  level TEXT NOT NULL CHECK (level IN ('bachelors','masters','doctoral')),
  degree TEXT,
  subject_area TEXT,
  subject_derived INTEGER NOT NULL DEFAULT 1,
  source_id TEXT NOT NULL REFERENCES sources(id)
);
CREATE INDEX idx_programs_university ON programs(university_id);
CREATE INDEX idx_programs_subject ON programs(subject_area);

CREATE TABLE tuition_information (
  id TEXT PRIMARY KEY,
  university_id TEXT NOT NULL REFERENCES universities(id),
  level TEXT NOT NULL CHECK (level IN ('bachelors','masters','doctoral','all')),
  student_group TEXT NOT NULL,
  label TEXT NOT NULL,
  amount_min REAL,
  amount_max REAL,
  currency TEXT NOT NULL,
  period TEXT NOT NULL CHECK (period IN ('year','semester','programme')),
  applies_from TEXT,
  note TEXT,
  source_id TEXT NOT NULL REFERENCES sources(id)
);
CREATE INDEX idx_tuition_university ON tuition_information(university_id);

CREATE TABLE admission_requirements (
  id TEXT PRIMARY KEY,
  university_id TEXT NOT NULL REFERENCES universities(id),
  level TEXT NOT NULL CHECK (level IN ('bachelors','masters','doctoral','all')),
  kind TEXT NOT NULL CHECK (kind IN ('english_test','other')),
  test TEXT,
  min_overall REAL,
  min_section REAL,
  required_tests TEXT,
  detail TEXT NOT NULL,
  source_id TEXT NOT NULL REFERENCES sources(id)
);
CREATE INDEX idx_requirements_university ON admission_requirements(university_id);

CREATE TABLE application_deadlines (
  id TEXT PRIMARY KEY,
  university_id TEXT REFERENCES universities(id),
  scholarship_id TEXT,
  level TEXT NOT NULL CHECK (level IN ('bachelors','masters','doctoral','all')),
  intake TEXT,
  label TEXT NOT NULL,
  date_iso TEXT,
  recurring_md TEXT,
  date_text TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('application','scholarship','payment','document')),
  note TEXT,
  source_id TEXT NOT NULL REFERENCES sources(id)
);
CREATE INDEX idx_deadlines_university ON application_deadlines(university_id);

CREATE TABLE scholarships (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  provider TEXT NOT NULL,
  provider_type TEXT CHECK (provider_type IS NULL OR provider_type IN ('government','university','foundation')),
  university_id TEXT REFERENCES universities(id),
  host_country_code TEXT,
  funding_type TEXT CHECK (funding_type IS NULL OR funding_type IN ('full','partial')),
  funding_percent REAL,
  tuition_coverage TEXT,
  living_allowance TEXT,
  other_benefits TEXT,
  nationality_rule TEXT CHECK (nationality_rule IS NULL OR nationality_rule IN ('any_except','list','group','unspecified')),
  eligible_nationalities TEXT,
  need_based INTEGER NOT NULL DEFAULT 0,
  merit_based INTEGER NOT NULL DEFAULT 0,
  documents TEXT,
  deadline_text TEXT,
  deadline_iso TEXT,
  link TEXT,
  note TEXT,
  source_id TEXT NOT NULL REFERENCES sources(id)
);
CREATE TABLE scholarship_categories (
  scholarship_id TEXT NOT NULL REFERENCES scholarships(id),
  category TEXT NOT NULL CHECK (category IN ('fully_funded','partially_funded','merit','need','government','university','research')),
  PRIMARY KEY (scholarship_id, category)
);
CREATE TABLE scholarship_levels (
  scholarship_id TEXT NOT NULL REFERENCES scholarships(id),
  level TEXT NOT NULL CHECK (level IN ('bachelors','masters','doctoral')),
  PRIMARY KEY (scholarship_id, level)
);
CREATE TABLE scholarship_eligibility (
  scholarship_id TEXT NOT NULL REFERENCES scholarships(id),
  position INTEGER NOT NULL,
  statement TEXT NOT NULL,
  PRIMARY KEY (scholarship_id, position)
);
CREATE TABLE scholarship_excluded_nationalities (
  scholarship_id TEXT NOT NULL REFERENCES scholarships(id),
  country_code TEXT NOT NULL,
  PRIMARY KEY (scholarship_id, country_code)
);

-- Request throttling for the AI counselor endpoint (per hashed client key, per minute window).
CREATE TABLE rate_limits (
  key TEXT NOT NULL,
  window_start INTEGER NOT NULL,
  hits INTEGER NOT NULL,
  PRIMARY KEY (key, window_start)
);
