import { requestBuffer, requestForm, requestJson } from "@/api/http";
import type {
  ChallengeResponse,
  PublicCertificateRecord,
} from "@/features/certificates/types/certificate";

const PUBLIC_CERTIFICATE_TIMEOUT_MS = 10_000;

export type MyCertificate = {
  asset_id: string;
  title: string;
  encrypted_cid: string | null;
  created_at: string;
  type: string | null;
  share_token: string | null;
  share_link: string | null;
  certificate_id?: string | null;
};

type UploadAssetResponse = {
  asset: {
    asset_id: string;
    title: string;
    encrypted_cid: string;
    content_hash: string;
    share_token?: string | null;
  };
};

export const certificatesApi = {
  checkIpfsHealth() {
    return requestJson<{ connected: boolean; apiUrl: string; error?: string }>("/ipfs/health");
  },

  registerCommitment(commitmentHash: string, wrapped_key?: string) {
    return requestJson<{ accepted: boolean; commitmentHash: string }>("/certificates", {
      method: "POST",
      body: JSON.stringify({ commitmentHash, wrapped_key }),
    });
  },

  async createCertificateCommitment(payload: {
    content: string;
    title: string;
    category: string;
    description: string;
    recipientType: string;
    recipientId: string;
    certificateDetails: Array<{ label: string; value: string }>;
    wrapped_key?: string;
  }) {
    const { ethers } = await import("ethers");
    const currentDate = new Date().toISOString().split("T")[0];

    const commitmentHash = ethers.keccak256(
      ethers.AbiCoder.defaultAbiCoder().encode(
        ["address", "string", "string", "string", "string", "string", "string", "string"],
        [
          "0x0000000000000000000000000000000000000000",
          payload.content,
          payload.title,
          payload.category,
          payload.description,
          payload.recipientType,
          payload.recipientId,
          currentDate,
        ],
      ),
    );

    await certificatesApi.registerCommitment(commitmentHash, payload.wrapped_key);
    return { commitmentHash };
  },

//   uploadEncryptedAsset(
//   encryptedFile: Blob,
//   metadata: {
//     title: string;
//     type?: string;
//     content_hash: string;
//     wallet_address: string;
//     wrapped_key?: string;
//     asset_id?: string;
//     assigned_nominee_id?: string;
//     recipient_email?: string;
//   },
//   ) {
//     const formData = new FormData();
//     formData.append("file", encryptedFile, metadata.title || "certificate");
//     formData.append("title", metadata.title);
//     formData.append("wallet_address", metadata.wallet_address);
//     formData.append("content_hash", metadata.content_hash);

// if (metadata.recipient_email) formData.append("recipient_email", metadata.recipient_email);
//     if (metadata.type) formData.append("type", metadata.type);
//     if (metadata.wrapped_key) formData.append("wrapped_key", metadata.wrapped_key);
//     if (metadata.asset_id) formData.append("asset_id", metadata.asset_id);
//     if (metadata.assigned_nominee_id) {
//       formData.append("assigned_nominee_id", metadata.assigned_nominee_id);
//     }

//     return requestForm<UploadAssetResponse>("/assets", formData, { method: "POST" });
//   },


uploadEncryptedAsset(
  encryptedFile: Blob,
  metadata: {
    title: string;
    type?: string;
    content_hash: string;
    wallet_address: string;
    wrapped_key?: string;
    asset_id?: string;
    assigned_nominee_id?: string;
    recipient_email?: string;
    skip_ready_email?: string;  // ← ADD
  },
) {
  const formData = new FormData();
  formData.append("file", encryptedFile, metadata.title || "certificate");
  formData.append("title", metadata.title);
  formData.append("wallet_address", metadata.wallet_address);
  formData.append("content_hash", metadata.content_hash);

  if (metadata.recipient_email) formData.append("recipient_email", metadata.recipient_email);
  if (metadata.type) formData.append("type", metadata.type);
  if (metadata.wrapped_key) formData.append("wrapped_key", metadata.wrapped_key);
  if (metadata.asset_id) formData.append("asset_id", metadata.asset_id);
  if (metadata.assigned_nominee_id) formData.append("assigned_nominee_id", metadata.assigned_nominee_id);
  if (metadata.skip_ready_email) formData.append("skip_ready_email", metadata.skip_ready_email);  // ← ADD

  return requestForm<UploadAssetResponse>("/assets", formData, { method: "POST" });
},

  extractCertificateText(file: File) {
    const formData = new FormData();
    formData.append("file", file);
    return requestForm<{ extractedText: string }>("/extract/certificate", formData, {
      method: "POST",
    });
  },
  fetchMyCertificates(walletAddress: string, email?: string) {
    const params = new URLSearchParams({ wallet: walletAddress });
    if (email) params.append('email', email);
    return requestJson<MyCertificate[]>(`/certificates/my?${params.toString()}`);
  },
 
  generateShareLink(assetId: string) {
    return requestJson<{ share_link: string; share_token: string }>(
      `/certificates/${encodeURIComponent(assetId)}/generate-share-link`,
    );
  },

  bindCertificateToAsset(assetId: string, certificateId: string) {
    return requestJson<{ asset_id: string; certificate_id: string }>(
      `/certificates/${encodeURIComponent(assetId)}/bind-certificate`,
      {
        method: "POST",
        body: JSON.stringify({ certificateId }),
      },
    );
  },

  fetchPublicCertificate(shareToken: string) {
    return requestJson<PublicCertificateRecord>(
      `/certificates/public/${encodeURIComponent(shareToken)}`,
      { includeAuth: false, timeoutMs: PUBLIC_CERTIFICATE_TIMEOUT_MS },
    );
  },

  fetchCertificateBytes(shareToken: string) {
    return requestBuffer(`/certificates/view/${encodeURIComponent(shareToken)}`, {
      includeAuth: false,
      timeoutMs: 90_000,
    });
  },

  requestUnwrapChallenge(shareToken: string, walletAddress: string) {
    return requestJson<ChallengeResponse>(
      `/certificates/public/${encodeURIComponent(shareToken)}/challenge`,
      {
        method: "POST",
        body: JSON.stringify({ walletAddress }),
        includeAuth: false,
        timeoutMs: 90_000,
      },
    );
  },

  notifyRevoked(assetId: string) {
    return requestJson<{ ok: boolean }>(
      `/certificates/${encodeURIComponent(assetId)}/notify-revoked`,
      { method: "POST" },
    );
  },

  unwrapCertificateKey(params: {
    shareToken: string;
    walletAddress: string;
    nonce: string;
    signature: string;
  }) {
    return requestJson<{ wrapped_key: string }>(
      `/certificates/public/${encodeURIComponent(params.shareToken)}/unwrap-key`,
      {
        method: "POST",
        body: JSON.stringify({
          walletAddress: params.walletAddress,
          nonce: params.nonce,
          signature: params.signature,
        }),
        includeAuth: false,
        timeoutMs: 90_000,
      },
    );
  },
};
