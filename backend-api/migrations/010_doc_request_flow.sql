-- Document Request Templates: created by an organization user
CREATE TABLE IF NOT EXISTS document_request_templates (
  template_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_user_id   UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  template_name VARCHAR(255) NOT NULL,
  created_at    TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_drt_org_user ON document_request_templates (org_user_id);

-- Document types required per template
CREATE TABLE IF NOT EXISTS document_request_items (
  item_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES document_request_templates(template_id) ON DELETE CASCADE,
  doc_type    VARCHAR(255) NOT NULL  -- e.g. "Government ID", "Degree Certificate"
);

CREATE INDEX IF NOT EXISTS idx_dri_template ON document_request_items (template_id);

-- One invite per (template, email)
CREATE TABLE IF NOT EXISTS document_request_invites (
  invite_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id        UUID NOT NULL REFERENCES document_request_templates(template_id) ON DELETE CASCADE,
  email              VARCHAR(150) NOT NULL,
  status             VARCHAR(20) NOT NULL DEFAULT 'PENDING',  -- PENDING | FULFILLED
  fulfilled_asset_id UUID REFERENCES assets(asset_id) ON DELETE SET NULL,
  upload_note        TEXT,
  created_at         TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  fulfilled_at       TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_drinv_template ON document_request_invites (template_id);
CREATE INDEX IF NOT EXISTS idx_drinv_email    ON document_request_invites (email);
