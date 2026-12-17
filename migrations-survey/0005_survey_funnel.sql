ALTER TABLE survey_responses ADD COLUMN source TEXT;

CREATE TABLE survey_funnel (
  source TEXT PRIMARY KEY,
  impressions INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  starts INTEGER NOT NULL DEFAULT 0
);

INSERT INTO survey_funnel (source) VALUES ('home'), ('result'), ('direct');
