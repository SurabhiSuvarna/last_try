-- Add on-chain certificate id for O(1) chain verification lookup
ALTER TABLE assets
ADD COLUMN certificate_id VARCHAR(100) NULL;

CREATE INDEX idx_assets_certificate_id ON assets(certificate_id) WHERE certificate_id IS NOT NULL;
