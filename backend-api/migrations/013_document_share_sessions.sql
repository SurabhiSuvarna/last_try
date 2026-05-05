-- 013: Temporary document share sessions with blockchain proof metadata

CREATE TABLE IF NOT EXISTS document_share_sessions (
  session_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  access_token           VARCHAR(128) NOT NULL UNIQUE,
  access_key_hash        VARCHAR(255) NOT NULL,
  invite_id              UUID NOT NULL REFERENCES document_request_invites(invite_id) ON DELETE CASCADE,
  template_id            UUID NOT NULL REFERENCES document_request_templates(template_id) ON DELETE CASCADE,
  org_user_id            UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  shared_by_user_id      UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  shared_by_email        VARCHAR(150) NOT NULL,
  access_expires_at      TIMESTAMP WITH TIME ZONE NOT NULL,
  status                 VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
  proof_commitment_hash  VARCHAR(66) NOT NULL,
  proof_certificate_id   VARCHAR(100),
  proof_tx_hash          VARCHAR(66),
  proof_chain_id         INTEGER,
  proof_recorded_at      TIMESTAMP WITH TIME ZONE,
  created_at             TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at             TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_dss_invite           ON document_share_sessions (invite_id);
CREATE INDEX IF NOT EXISTS idx_dss_template         ON document_share_sessions (template_id);
CREATE INDEX IF NOT EXISTS idx_dss_org_user         ON document_share_sessions (org_user_id);
CREATE INDEX IF NOT EXISTS idx_dss_shared_by_user   ON document_share_sessions (shared_by_user_id);
CREATE INDEX IF NOT EXISTS idx_dss_status           ON document_share_sessions (status);
CREATE INDEX IF NOT EXISTS idx_dss_access_expires   ON document_share_sessions (access_expires_at);

CREATE TABLE IF NOT EXISTS document_share_session_items (
  session_item_id  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id       UUID NOT NULL REFERENCES document_share_sessions(session_id) ON DELETE CASCADE,
  item_id          UUID NOT NULL REFERENCES document_request_items(item_id) ON DELETE CASCADE,
  asset_id         UUID NOT NULL REFERENCES assets(asset_id) ON DELETE CASCADE,
  share_token      VARCHAR(255) NOT NULL,
  created_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  UNIQUE (session_id, item_id)
);

CREATE INDEX IF NOT EXISTS idx_dssi_session ON document_share_session_items (session_id);
CREATE INDEX IF NOT EXISTS idx_dssi_item    ON document_share_session_items (item_id);
CREATE INDEX IF NOT EXISTS idx_dssi_asset   ON document_share_session_items (asset_id);
