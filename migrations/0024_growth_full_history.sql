-- Marks a profile whose history is allowed to start at the earliest official
-- date instead of the default one-year window. Existing rows stay on the
-- one-year policy until an administrator grants this flag.
ALTER TABLE growth_profiles ADD COLUMN full_history INTEGER NOT NULL DEFAULT 0
  CHECK (full_history IN (0, 1));
