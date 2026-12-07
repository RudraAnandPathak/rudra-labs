-- EduRoute 1.4.1: a fact whose sources disagree is flagged, not silently resolved.
ALTER TABLE profile_facts ADD COLUMN conflict INTEGER NOT NULL DEFAULT 0;
