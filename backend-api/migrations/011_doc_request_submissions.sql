-- 011: Upgrade document request flow to per-item submissions

-- 1. Add invite_token to invites (secure, unique per invite)
ALTER TABLE document_request_invites
  ADD COLUMN IF NOT EXISTS invite_token UUID NOT NULL DEFAULT gen_random_uuid();

-- 2. Unique index on token for fast lookups
CREATE UNIQUE INDEX IF NOT EXISTS idx_drinv_token ON document_request_invites (invite_token);

-- 3. Expand status to include partial completion
ALTER TABLE document_request_invites
  ALTER COLUMN status TYPE VARCHAR(30);

UPDATE document_request_invites SET status = 'PENDING' WHERE status NOT IN ('PENDING','FULFILLED');

-- 4. Drop old single-asset columns (replaced by submissions table)
ALTER TABLE document_request_invites
  DROP COLUMN IF EXISTS fulfilled_asset_id,
  DROP COLUMN IF EXISTS upload_note;

-- 5. Per-document submission table
CREATE TABLE IF NOT EXISTS document_request_submissions (
  submission_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invite_id     UUID NOT NULL REFERENCES document_request_invites(invite_id) ON DELETE CASCADE,
  item_id       UUID NOT NULL REFERENCES document_request_items(item_id)    ON DELETE CASCADE,
  asset_id      UUID REFERENCES assets(asset_id) ON DELETE SET NULL,
  upload_note   TEXT,
  created_at    TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE (invite_id, item_id)   -- one submission row per (invite, required-doc)
);

CREATE INDEX IF NOT EXISTS idx_drsub_invite ON document_request_submissions (invite_id);
CREATE INDEX IF NOT EXISTS idx_drsub_item   ON document_request_submissions (item_id);
