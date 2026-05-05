export interface ExtractedFields {
  title: string;
  recipient: string;
  issuer: string;
  date: string;
  description: string;
}

export type UploadState =
  | "idle"
  | "uploading"
  | "encrypting"
  | "ipfs-storing"
  | "extracting"
  | "hashing"
  | "issuing"
  | "complete"
  | "error";

export interface PublicCertificateRecord {
  asset_id: string;
  title: string;
  encrypted_cid: string;
  created_at: string;
  type: string | null;
  share_token: string;
  share_link: string;
  requires_wallet_unwrap: boolean;
  chain_verification: {
    commitment_hash: string;
    valid: boolean;
    certificate_id: string | null;
    checked_at: string;
  };
}

export interface ChallengeResponse {
  nonce: string;
  message: string;
  expiresAt: string;
}

export interface UnwrapResponse {
  wrapped_key: string;
}
