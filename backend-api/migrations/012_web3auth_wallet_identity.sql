-- 012_web3auth_wallet_identity.sql
-- Wallet-canonical auth hardening: challenge-based login, consent tracking,
-- wallet migration linkage, and server-side JWT invalidation support.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS legacy_wallet_address VARCHAR(255),
  ADD COLUMN IF NOT EXISTS legacy_wallet_deprecated_at TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS session_version INTEGER NOT NULL DEFAULT 1;

CREATE UNIQUE INDEX IF NOT EXISTS ux_users_legacy_wallet_address
  ON users (legacy_wallet_address);

CREATE TABLE IF NOT EXISTS auth_challenges (
  challenge_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_address VARCHAR(255) NOT NULL,
  purpose VARCHAR(40) NOT NULL,
  domain VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  nonce VARCHAR(130) NOT NULL,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  used_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_challenges_wallet_purpose_created
  ON auth_challenges (wallet_address, purpose, created_at);

CREATE TABLE IF NOT EXISTS wallet_consents (
  consent_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_address VARCHAR(255) NOT NULL,
  consent_version VARCHAR(32) NOT NULL,
  consent_hash VARCHAR(128) NOT NULL,
  accepted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  withdrawn_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_wallet_consents_wallet_version
  ON wallet_consents (wallet_address, consent_version);

CREATE TABLE IF NOT EXISTS wallet_links (
  link_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  legacy_wallet_address VARCHAR(255) NOT NULL,
  primary_wallet_address VARCHAR(255) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  legacy_deprecated_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE (primary_wallet_address, is_active)
);

CREATE INDEX IF NOT EXISTS idx_wallet_links_user_active
  ON wallet_links (user_id, is_active);
