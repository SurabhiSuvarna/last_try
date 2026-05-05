-- 014: Persist verifier + OSINT intelligence for document request invites

ALTER TABLE document_request_invites
  ADD COLUMN IF NOT EXISTS intelligence_status VARCHAR(30) NOT NULL DEFAULT 'NOT_STARTED',
  ADD COLUMN IF NOT EXISTS intelligence_report JSONB,
  ADD COLUMN IF NOT EXISTS intelligence_error TEXT,
  ADD COLUMN IF NOT EXISTS intelligence_generated_at TIMESTAMP WITH TIME ZONE;

CREATE INDEX IF NOT EXISTS idx_drinv_intelligence_status
  ON document_request_invites (intelligence_status);
