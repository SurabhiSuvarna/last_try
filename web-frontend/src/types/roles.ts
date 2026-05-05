export const APP_ROLES = ["ISSUER", "VERIFIER", "HOLDER", "ADMIN", "ORGANIZATION"] as const;

export type AppRole = (typeof APP_ROLES)[number];

export const BACKEND_ROLE_TO_APP_ROLE: Record<string, AppRole> = {
  ISSUER: "ISSUER",
  VERIFIER: "VERIFIER",
  OWNER: "HOLDER",
  STUDENT: "HOLDER",
  HOLDER: "HOLDER",
  ADMIN: "ADMIN",
  ORGANIZATION: "ORGANIZATION",
};

export function normalizeRole(role?: string | null): AppRole | null {
  if (!role) {
    return null;
  }

  return BACKEND_ROLE_TO_APP_ROLE[role.toUpperCase()] ?? null;
}
