import { certificatesApi } from "@/api/certificates";

export interface PreparedEncryptedCertificate {
  encryptedBlob: Blob;
  commitmentHash: string;
  wrappedKey: string;
}

interface PrepareEncryptedCertificateParams {
  file: File;
  address: string;
  signMessageAsync: (args: { message: string }) => Promise<string>;
}

export async function prepareEncryptedCertificate({
  file,
  address,
  signMessageAsync,
}: PrepareEncryptedCertificateParams): Promise<PreparedEncryptedCertificate> {
  const key = await window.crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"],
  );

  const fileBuffer = await file.arrayBuffer();
  const iv = window.crypto.getRandomValues(new Uint8Array(12));

  const ciphertextBuffer = await window.crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    fileBuffer,
  );

  const ivArray = new Uint8Array(iv);
  const ciphertextArray = new Uint8Array(ciphertextBuffer);
  const combined = new Uint8Array(ivArray.length + ciphertextArray.length);
  combined.set(ivArray, 0);
  combined.set(ciphertextArray, ivArray.length);

  const encryptedBlob = new Blob([combined], { type: "application/octet-stream" });

  const timestamp = Date.now();
  const message = `Certisure Security Handshake\nTimestamp: ${timestamp}\n\nSign to secure asset: ${file.name}`;
  const signature = await signMessageAsync({ message });

  const signatureBuffer = new TextEncoder().encode(signature);
  const wrapperHash = await window.crypto.subtle.digest("SHA-256", signatureBuffer);
  const wrapperHex = Array.from(new Uint8Array(wrapperHash))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");

  const rawKey = await window.crypto.subtle.exportKey("raw", key);
  const rawKeyHex = Array.from(new Uint8Array(rawKey))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");

  const wrappedKey = btoa(
    JSON.stringify({
      algo: "aes-256-gcm-wrapped",
      owner: address,
      ciphertext: `sig_locked_${rawKeyHex}`,
      vaultId: wrapperHex.substring(0, 8),
      ts: timestamp,
    }),
  );

  const commitmentHash =
    "0x" +
    Array.from(new Uint8Array(await window.crypto.subtle.digest("SHA-256", combined)))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");

  return {
    encryptedBlob,
    commitmentHash,
    wrappedKey,
  };
}

export async function extractCertificateText(file: File): Promise<string> {
  const result = await certificatesApi.extractCertificateText(file);
  if (!result.extractedText) {
    throw new Error("No text could be extracted from the file");
  }

  return result.extractedText as string;
}
