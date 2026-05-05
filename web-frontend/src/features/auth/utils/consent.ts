import type { ConsentPayload } from "@/services/auth.api";

const CONSENT_VERSION = "v1.0";
const CONSENT_STATEMENT =
  "I consent to Certisure wallet-based authentication and privacy policy processing as per DPDP compliance.";
const FALLBACK_CONSENT_HASH =
  "15c9f68ec7c1f0186edb3fd88de9c36d1f38d8eca8fda170f7f80bcf90032f01";

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("");
}

export async function buildConsentPayload(): Promise<ConsentPayload> {
  const message = `${CONSENT_VERSION}|${CONSENT_STATEMENT}`;

  if (typeof window === "undefined" || !window.crypto?.subtle) {
    return {
      consent_version: CONSENT_VERSION,
      consent_hash: FALLBACK_CONSENT_HASH,
    };
  }

  const encoded = new TextEncoder().encode(message);
  const digest = await window.crypto.subtle.digest("SHA-256", encoded);

  return {
    consent_version: CONSENT_VERSION,
    consent_hash: bytesToHex(new Uint8Array(digest)),
  };
}
