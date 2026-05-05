import { certificatesApi } from "@/api/certificates";
import type {
  ChallengeResponse,
  PublicCertificateRecord,
  UnwrapResponse,
} from "@/features/certificates/types/certificate";

export function shortToken(value: string | null | undefined): string {
  if (!value) return "n/a";
  if (value.length <= 12) return value;
  return `${value.slice(0, 6)}...${value.slice(-4)}`;
}

export function fetchPublicCertificate(shareToken: string): Promise<PublicCertificateRecord> {
  return certificatesApi.fetchPublicCertificate(shareToken);
}

export function fetchCertificateBytes(shareToken: string): Promise<ArrayBuffer> {
  return certificatesApi.fetchCertificateBytes(shareToken);
}

export function requestUnwrapChallenge(
  shareToken: string,
  walletAddress: string,
): Promise<ChallengeResponse> {
  return certificatesApi.requestUnwrapChallenge(shareToken, walletAddress);
}

export function unwrapCertificateKey(params: {
  shareToken: string;
  walletAddress: string;
  nonce: string;
  signature: string;
}): Promise<UnwrapResponse> {
  return certificatesApi.unwrapCertificateKey(params);
}
