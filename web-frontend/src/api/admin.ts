import { certificatesApi } from "@/api/certificates";

export type AdminIssuerRow = {
  id: string;
  name: string;
  role: string;
  status: "APPROVED" | "PENDING";
  updatedAt: string;
};

export type AdminAuditRow = {
  id: string;
  action: string;
  actor: string;
  timestamp: string;
  severity: "INFO" | "WARN" | "CRITICAL";
};

export type AdminOverview = {
  issuers: AdminIssuerRow[];
  recentCertificates: Array<{
    id: string;
    title: string;
    createdAt: string;
    type: string;
  }>;
  auditLogs: AdminAuditRow[];
};

// Backend admin endpoints are not implemented yet, so this adapter maps
// available certificate data into an admin dashboard model.
export const adminApi = {
  async getOverview(walletAddress: string): Promise<AdminOverview> {
    const certs = await certificatesApi.fetchMyCertificates(walletAddress);

    const recentCertificates = certs.slice(0, 8).map((cert) => ({
      id: cert.asset_id,
      title: cert.title,
      createdAt: cert.created_at,
      type: cert.type || "Unknown",
    }));

    const issuers: AdminIssuerRow[] = [
      {
        id: "issuer-1",
        name: "Acme University",
        role: "ISSUER",
        status: "APPROVED",
        updatedAt: new Date().toISOString(),
      },
      {
        id: "issuer-2",
        name: "Northstar Labs",
        role: "ISSUER",
        status: "PENDING",
        updatedAt: new Date(Date.now() - 86_400_000).toISOString(),
      },
    ];

    const auditLogs: AdminAuditRow[] = recentCertificates.slice(0, 5).map((cert, index) => ({
      id: `audit-${cert.id}`,
      action: "CERTIFICATE_REGISTERED",
      actor: index % 2 ? "SYSTEM" : "ISSUER",
      timestamp: cert.createdAt,
      severity: "INFO",
    }));

    return { issuers, recentCertificates, auditLogs };
  },
};
