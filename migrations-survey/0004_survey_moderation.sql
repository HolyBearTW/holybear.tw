ALTER TABLE survey_responses ADD COLUMN content_status TEXT NOT NULL DEFAULT 'valid'
  CHECK (content_status IN ('valid', 'review', 'invalid'));
ALTER TABLE survey_responses ADD COLUMN content_reason TEXT NOT NULL DEFAULT '未檢查';
