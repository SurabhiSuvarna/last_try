const SAFE_CERT_ID = /^[a-zA-Z0-9_-]{6,128}$/;

export function sanitizeText(input: string): string {
  return input.replace(/[<>]/g, "").trim();
}

export function isPotentialCertificateId(value: string): boolean {
  return SAFE_CERT_ID.test(value);
}
