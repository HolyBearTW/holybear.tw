ALTER TABLE growth_profiles ADD COLUMN recent_login INTEGER CHECK (recent_login IN (0, 1));
ALTER TABLE growth_profiles ADD COLUMN recent_login_at TEXT;
