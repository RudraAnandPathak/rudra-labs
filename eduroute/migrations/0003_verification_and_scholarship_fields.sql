-- EduRoute 1.1: verification metadata on sources and richer, structured scholarship criteria.
ALTER TABLE sources ADD COLUMN academic_year TEXT;
ALTER TABLE sources ADD COLUMN verification_status TEXT NOT NULL DEFAULT 'verified'
  CHECK (verification_status IN ('verified','partially_verified','awaiting_verification','reference_only'));
ALTER TABLE sources ADD COLUMN link_status TEXT NOT NULL DEFAULT 'unchecked'
  CHECK (link_status IN ('ok','redirected','blocked','broken','unchecked'));
ALTER TABLE sources ADD COLUMN link_checked_on TEXT;

ALTER TABLE scholarships ADD COLUMN academic_year TEXT;
ALTER TABLE scholarships ADD COLUMN application_url TEXT;
ALTER TABLE scholarships ADD COLUMN subjects_json TEXT;            -- JSON array of subject areas the scholarship is restricted to; NULL = not stated
ALTER TABLE scholarships ADD COLUMN eligible_codes_json TEXT;      -- JSON array of ISO country codes when the rule is a list; NULL = not recorded
ALTER TABLE scholarships ADD COLUMN min_academic TEXT;             -- published academic requirement, as text
