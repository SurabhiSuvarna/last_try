

import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Loader2, AlertCircle, ShieldOff, ShieldCheck,
  Clock, ExternalLink, RefreshCw, BadgeCheck, XCircle,
  TrendingUp, Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { useWalletAccount } from "@/hooks/useWalletAccount";
import { certificatesApi, type MyCertificate } from "@/api/certificates";
import { revokeCertificateWithWallet } from "@/lib/certificateChain";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogDescription,
  DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { getAuthTokenFromStorage } from "@/services/sessionStorage";
import { useAuthStore } from "@/store/auth-store";
import { API_BASE_URL } from "@/lib/apiConfig";

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4001/api';

type RevokeState = "idle" | "confirming" | "revoking" | "revoked";

interface CertificateRowState {
  revokeState: RevokeState;
  txHash: string | null;
  error: string | null;
}

interface Verification {
  verification_id: string;
  issuer_email: string;
  requester_fullname: string | null;
  description: string | null;
  status: "SENT" | "PENDING" | "VERIFIED" | "REJECTED";
  created_at: string;
  asset_id: string | null;
}

interface CertificateRelevance {
  title: string;
  relevance_score: number;
  market_demand: "high" | "medium" | "low";
  reason: string;
}

interface MarketInsight {
  certificate_relevance: CertificateRelevance[];
  suited_roles: string[];
  missing_trending_skills: string[];
  market_positioning: string;
}

function useCertificateRowState(certificates: MyCertificate[]) {
  const [rowState, setRowState] = useState<Record<string, CertificateRowState>>({});

  useEffect(() => {
    setRowState((prev) => {
      const next: Record<string, CertificateRowState> = {};
      for (const cert of certificates) {
        next[cert.asset_id] = prev[cert.asset_id] ?? { revokeState: "idle", txHash: null, error: null };
      }
      return next;
    });
  }, [certificates]);

  const getRow = (assetId: string): CertificateRowState =>
    rowState[assetId] ?? { revokeState: "idle", txHash: null, error: null };

  const updateRow = (assetId: string, patch: Partial<CertificateRowState>) =>
    setRowState((prev) => ({
      ...prev,
      [assetId]: { ...(prev[assetId] ?? { revokeState: "idle", txHash: null, error: null }), ...patch },
    }));

  return { getRow, updateRow };
}

type Tab = "issued" | "verified";

const VER_STATUS = {
  SENT: { label: "Sent", color: "text-amber-400", icon: Clock },
  PENDING: { label: "Pending", color: "text-amber-400", icon: Clock },
  VERIFIED: { label: "Verified", color: "text-emerald-400", icon: BadgeCheck },
  REJECTED: { label: "Rejected", color: "text-red-400", icon: XCircle },
};

function demandColor(demand: string) {
  if (demand === "high") return { text: "text-green-400", bg: "bg-green-500/10 border-green-500/20" };
  if (demand === "medium") return { text: "text-yellow-400", bg: "bg-yellow-500/10 border-yellow-500/20" };
  return { text: "text-red-400", bg: "bg-red-500/10 border-red-500/20" };
}

export default function HolderCertificatesPage() {
  const navigate = useNavigate();
  const { address } = useWalletAccount();
  const user = useAuthStore((state) => state.user);
  const [tab, setTab] = useState<Tab>("issued");

  const [allAssets, setAllAssets] = useState<MyCertificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [confirmAssetId, setConfirmAssetId] = useState<string | null>(null);

  const [verifications, setVerifications] = useState<Verification[]>([]);
  const [verLoading, setVerLoading] = useState(true);

  const verificationAssetIds = new Set(
    verifications.map((v) => v.asset_id).filter(Boolean) as string[]
  );
  const certificates = allAssets.filter((c) => !verificationAssetIds.has(c.asset_id));

  const { getRow, updateRow } = useCertificateRowState(certificates);
  const confirmCert = confirmAssetId ? allAssets.find((c) => c.asset_id === confirmAssetId) : null;

  // ── Market Relevance only ─────────────────────────────────────────────────
  const [marketInsight, setMarketInsight] = useState<MarketInsight | null>(null);
  const [marketLoading, setMarketLoading] = useState(false);
  const [marketExpanded, setMarketExpanded] = useState(false);

  const fetchMarketInsight = async (certs: MyCertificate[]) => {
    if (!certs.length) return;
    setMarketLoading(true);
    try {
      const res = await fetch(`${API_BASE}/agents/market-insight`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          certificates: certs.map(c => ({ title: c.title, type: null }))
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.market_insight) setMarketInsight(data.market_insight);
      }
    } catch (err) {
      console.error("Market insight failed", err);
    } finally {
      setMarketLoading(false);
    }
  };

  const fetchAllAssets = useCallback(async () => {
    if (!address) return;
    setLoading(true);
    setFetchError(null);
    try {
      const data = await certificatesApi.fetchMyCertificates(address, user?.email);
      setAllAssets(data);
      fetchMarketInsight(data);
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : "Failed to load certificates");
    } finally {
      setLoading(false);
    }
  }, [address, user?.email]);

  const fetchVerifications = useCallback(async () => {
    const token = getAuthTokenFromStorage();
    const email = user?.email;
    if (!token || !email) return;
    setVerLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/verifications?requester_email=${encodeURIComponent(email)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setVerifications(await res.json());
    } catch { /* silent */ }
    finally { setVerLoading(false); }
  }, [user?.email]);

  useEffect(() => { void fetchAllAssets(); }, [fetchAllAssets]);
  useEffect(() => { void fetchVerifications(); }, [fetchVerifications]);

  const startRevoke = (assetId: string) => {
    updateRow(assetId, { revokeState: "confirming", error: null });
    setConfirmAssetId(assetId);
  };
  const cancelRevoke = () => {
    if (confirmAssetId) updateRow(confirmAssetId, { revokeState: "idle" });
    setConfirmAssetId(null);
  };
  const confirmRevoke = async () => {
    if (!confirmAssetId || !confirmCert) return;
    const assetId = confirmAssetId;
    const cert = confirmCert;
    setConfirmAssetId(null);
    const certId = cert.certificate_id ?? undefined;
    if (!certId) {
      updateRow(assetId, { revokeState: "idle", error: "Certificate ID not found." });
      toast.error("Certificate ID not found — cannot revoke.");
      return;
    }
    updateRow(assetId, { revokeState: "revoking", error: null });
    try {
      const result = await revokeCertificateWithWallet(certId);
      try { await certificatesApi.notifyRevoked(assetId); } catch { /* non-fatal */ }
      updateRow(assetId, { revokeState: "revoked", txHash: result.txHash });
      toast.success(`Certificate #${certId} revoked on-chain.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Revocation failed";
      updateRow(assetId, { revokeState: "idle", error: msg });
      toast.error(msg);
    }
  };

  if (!address) {
    return (
      <div className="min-h-[calc(100vh-64px)] flex items-center justify-center bg-background relative overflow-hidden">
        <div className="absolute top-0 left-0 w-[50%] h-[50%] bg-primary/10 blur-[120px] rounded-full pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-[50%] h-[50%] bg-pending/10 blur-[120px] rounded-full pointer-events-none" />
        <div className="relative z-10 text-center space-y-4 max-w-md p-8 rounded-2xl border border-white/10 bg-background/40 backdrop-blur-md shadow-2xl">
          <AlertCircle className="mx-auto h-12 w-12 text-warning" />
          <p className="text-muted-foreground text-lg">Connect your wallet to view your certificates.</p>
          <Button variant="outline" className="rounded-full bg-background/50 hover:bg-white/5 border-white/10" onClick={() => navigate("/dashboard")}>
            Back to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-64px)] bg-background text-foreground py-10 relative overflow-hidden">
      <div className="absolute top-[-10%] right-[-5%] w-[40%] h-[40%] bg-primary/10 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-[-10%] left-[-5%] w-[40%] h-[40%] bg-info/10 blur-[120px] rounded-full pointer-events-none" />

      <div className="container mx-auto max-w-5xl px-4 relative z-10 animate-fade-in">

        {/* Header */}
        <div className="mb-6 flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-4xl font-extrabold tracking-tight text-white">My Certificates</h1>
            <p className="text-muted-foreground mt-2 text-base">Manage your issued and verified certificates.</p>
          </div>
          <Button
            variant="outline" size="sm"
            onClick={() => { void fetchAllAssets(); void fetchVerifications(); }}
            disabled={loading || verLoading}
            className="gap-2 border-slate-700 bg-slate-800/50 text-slate-300 hover:bg-slate-700"
          >
            <RefreshCw className={`h-4 w-4 ${(loading || verLoading) ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6 border-b border-slate-700">
          <button
            onClick={() => setTab("issued")}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === "issued" ? "border-primary text-white" : "border-transparent text-slate-400 hover:text-white"}`}
          >
            Issued Certificates
            {certificates.length > 0 && (
              <span className="ml-2 text-xs bg-primary/20 text-primary px-1.5 py-0.5 rounded-full">{certificates.length}</span>
            )}
          </button>
          <button
            onClick={() => setTab("verified")}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === "verified" ? "border-primary text-white" : "border-transparent text-slate-400 hover:text-white"}`}
          >
            Verified Certificates
            {verifications.length > 0 && (
              <span className="ml-2 text-xs bg-primary/20 text-primary px-1.5 py-0.5 rounded-full">{verifications.length}</span>
            )}
          </button>
        </div>

        {/* ── ISSUED TAB ── */}
        {tab === "issued" && (
          <>
            {loading && <div className="flex items-center justify-center py-24"><Loader2 className="h-8 w-8 animate-spin text-slate-400" /></div>}
            {!loading && fetchError && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-6 flex gap-3 items-start">
                <AlertCircle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-red-400">Failed to load certificates</p>
                  <p className="text-sm text-red-300 mt-1">{fetchError}</p>
                </div>
              </div>
            )}
            {!loading && !fetchError && certificates.length === 0 && (
              <div className="text-center py-24 space-y-4">
                <ShieldCheck className="mx-auto h-12 w-12 text-slate-600" />
                <p className="text-slate-400">No certificates found for this wallet.</p>
                <Button onClick={() => navigate("/requests/new")}>Request a Certificate</Button>
              </div>
            )}

            {!loading && !fetchError && certificates.length > 0 && (
              <>
                {/* ── Market Relevance Panel ── */}
                <div className="rounded-xl border border-white/10 overflow-hidden mb-4">
                  <button
                    onClick={() => setMarketExpanded(prev => !prev)}
                    className="w-full flex items-center justify-between p-4 bg-white/5 hover:bg-white/8 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <TrendingUp className="h-4 w-4 text-teal-400" />
                      <span className="text-sm font-medium text-white">Market Relevance</span>
                      {marketLoading && <Loader2 className="h-3 w-3 animate-spin text-gray-400" />}
                      {!marketLoading && !marketInsight && (
                        <span className="text-xs text-gray-500">Unavailable</span>
                      )}
                      {marketInsight && (
                        <span className="text-xs text-teal-400 bg-teal-500/10 border border-teal-500/20 px-2 py-0.5 rounded-md">
                          {marketInsight.suited_roles?.[0] || "View insights"}
                        </span>
                      )}
                    </div>
                    <svg className={`h-4 w-4 text-gray-400 transition-transform ${marketExpanded ? "rotate-180" : ""}`}
                      fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>

                  {marketExpanded && (
                    <div className="p-4 border-t border-white/10 space-y-4">
                      {marketLoading && (
                        <div className="flex items-center gap-2 text-sm text-gray-400">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Analysing your certificates against current market trends...
                        </div>
                      )}
                      {!marketLoading && !marketInsight && (
                        <div className="flex items-center gap-2 text-sm text-gray-500">
                          <AlertCircle className="h-4 w-4" />
                          Market insight could not be generated. Please try again later.
                        </div>
                      )}
                      {marketInsight && (
                        <>
                          {marketInsight.suited_roles?.length > 0 && (
                            <div>
                              <p className="text-xs text-gray-500 mb-2">Best suited roles for you</p>
                              <div className="flex flex-wrap gap-2">
                                {marketInsight.suited_roles.map((role) => (
                                  <span key={role} className="text-xs px-2.5 py-1 rounded-md bg-blue-500/10 border border-blue-500/20 text-blue-300">{role}</span>
                                ))}
                              </div>
                            </div>
                          )}
                          {marketInsight.certificate_relevance?.length > 0 && (
                            <div>
                              <p className="text-xs text-gray-500 mb-2">Certificate market relevance</p>
                              <div className="flex flex-col gap-2">
                                {marketInsight.certificate_relevance.map((cr) => {
                                  const dc = demandColor(cr.market_demand);
                                  return (
                                    <div key={cr.title} className="flex items-start gap-3 p-2.5 rounded-lg bg-white/5 border border-white/10">
                                      <div className="flex-1 min-w-0">
                                        <p className="text-xs font-medium text-white truncate">{cr.title}</p>
                                        <p className="text-xs text-gray-400 mt-0.5 leading-relaxed">{cr.reason}</p>
                                      </div>
                                      <div className="flex flex-col items-end gap-1 flex-shrink-0">
                                        <span className={`text-xs font-semibold ${dc.text}`}>{cr.relevance_score}%</span>
                                        <span className={`text-[10px] px-1.5 py-0.5 rounded border ${dc.bg} ${dc.text}`}>{cr.market_demand}</span>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                          {marketInsight.missing_trending_skills?.length > 0 && (
                            <div>
                              <div className="flex items-center gap-1.5 mb-2">
                                <Sparkles className="h-3 w-3 text-amber-400" />
                                <p className="text-xs text-gray-500">Trending skills to consider</p>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {marketInsight.missing_trending_skills.map((skill) => (
                                  <span key={skill} className="text-xs px-2.5 py-1 rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-300">+ {skill}</span>
                                ))}
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* ── Certificate list ── */}
                <div className="space-y-3">
                  {certificates.map((cert) => {
                    const row = getRow(cert.asset_id);
                    const certId = cert.certificate_id ?? undefined;
                    const isRevoked = row.revokeState === "revoked";
                    const isRevoking = row.revokeState === "revoking";
                    const canRevoke = !!certId && !isRevoked && !isRevoking;
                    const certRelevance = marketInsight?.certificate_relevance?.find(cr => cr.title === cert.title);

                    return (
                      <div
                        key={cert.asset_id}
                        className={`rounded-xl border p-5 flex flex-col sm:flex-row sm:items-center gap-4 transition-all duration-300 shadow-lg ${isRevoked ? "border-red-500/20 bg-red-500/5 hover:bg-red-500/10" : "border-white/10 bg-background/40 backdrop-blur-md hover:bg-white/5"}`}
                      >
                        <div className={`h-10 w-10 rounded-lg flex items-center justify-center shrink-0 ${isRevoked ? "bg-red-500/20 text-red-400" : "bg-blue-500/10 text-blue-400"}`}>
                          {isRevoked ? <ShieldOff className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-white truncate">{cert.title || "Untitled Certificate"}</span>
                            {isRevoked && <Badge variant="destructive" className="text-xs shrink-0">Revoked</Badge>}
                            {certId && !isRevoked && <Badge className="text-xs bg-emerald-500/20 text-emerald-300 border-emerald-500/30 shrink-0">#{certId}</Badge>}
                            {!certId && <Badge className="text-xs bg-amber-500/10 text-amber-400 border-amber-500/20 shrink-0 gap-1"><Clock className="h-3 w-3" />Pending ID</Badge>}

                            {/* Market demand badge */}
                            {certRelevance && (
                              <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-md border ${demandColor(certRelevance.market_demand).bg} ${demandColor(certRelevance.market_demand).text}`}>
                                <TrendingUp className="h-3 w-3" />
                                {certRelevance.market_demand} · {certRelevance.relevance_score}%
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-1">Issued {new Date(cert.created_at).toLocaleDateString()} · Asset {cert.asset_id.slice(0, 8)}…</p>
                          {row.txHash && <p className="text-xs text-slate-500 mt-1 font-mono break-all">Revoke tx: {row.txHash}</p>}
                          {row.error && <p className="text-xs text-red-400 mt-1">{row.error}</p>}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {cert.share_link ? (
                            <Button variant="ghost" size="sm" asChild className="text-slate-400 hover:text-white gap-1">
                              <a href={cert.share_link} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" />View</a>
                            </Button>
                          ) : (
                            <Button
                              variant="ghost" size="sm"
                              className="text-slate-400 hover:text-white gap-1"
                              onClick={async () => {
                                try {
                                  const { share_link } = await certificatesApi.generateShareLink(cert.asset_id);
                                  window.open(share_link, '_blank');
                                } catch {
                                  toast.error('Could not generate share link');
                                }
                              }}
                            >
                              <ExternalLink className="h-4 w-4" />View
                            </Button>
                          )}
                          {canRevoke && (
                            <Button variant="outline" size="sm" onClick={() => startRevoke(cert.asset_id)} className="gap-2 border-red-500/40 text-red-400 hover:bg-red-500/10 hover:border-red-500/60 hover:text-red-300">
                              <ShieldOff className="h-4 w-4" />Revoke
                            </Button>
                          )}
                          {isRevoking && (
                            <Button variant="outline" size="sm" disabled className="gap-2 border-slate-700 text-slate-500">
                              <Loader2 className="h-4 w-4 animate-spin" />Revoking…
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </>
        )}

        {/* ── VERIFIED TAB ── */}
        {tab === "verified" && (
          <>
            {verLoading && <div className="flex items-center justify-center py-24"><Loader2 className="h-8 w-8 animate-spin text-slate-400" /></div>}
            {!verLoading && verifications.length === 0 && (
              <div className="text-center py-24 space-y-4">
                <BadgeCheck className="mx-auto h-12 w-12 text-slate-600" />
                <p className="text-slate-400">No verification requests yet.</p>
                <Button variant="outline" onClick={() => navigate("/requests/new")}>Request Verification</Button>
              </div>
            )}
            {!verLoading && verifications.length > 0 && (
              <div className="space-y-3">
                {verifications.map((v) => {
                  const cfg = VER_STATUS[v.status];
                  const Icon = cfg.icon;
                  return (
                    <div key={v.verification_id} className="rounded-xl border border-white/10 bg-background/40 backdrop-blur-md p-5 flex flex-col sm:flex-row sm:items-center gap-4 shadow-lg hover:bg-white/5 transition-all">
                      <div className="h-10 w-10 rounded-lg flex items-center justify-center shrink-0 bg-primary/10 text-primary">
                        <BadgeCheck className="h-5 w-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-white">{v.issuer_email}</span>
                          <span className={`flex items-center gap-1 text-xs ${cfg.color}`}>
                            <Icon className="h-3.5 w-3.5" />{cfg.label}
                          </span>
                        </div>
                        {v.description && <p className="text-xs text-slate-400 mt-1">{v.description}</p>}
                        <p className="text-xs text-slate-500 mt-1">{new Date(v.created_at).toLocaleDateString()}</p>
                      </div>
                      <Button
                        variant="ghost" size="sm"
                        className="text-slate-400 hover:text-white gap-1 shrink-0"
                        onClick={async () => {
                          try {
                            if (v.asset_id) {
                              const { share_link } = await certificatesApi.generateShareLink(v.asset_id);
                              window.open(share_link, '_blank');
                            } else {
                              toast.info('No certificate file attached.');
                            }
                          } catch {
                            toast.error('Could not load certificate link');
                          }
                        }}
                      >
                        <ExternalLink className="h-4 w-4" /> View
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Revoke dialog */}
      <Dialog open={!!confirmAssetId} onOpenChange={(open) => { if (!open) cancelRevoke(); }}>
        <DialogContent className="bg-background/95 backdrop-blur-xl border-white/10 text-foreground max-w-md shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2">
              <ShieldOff className="h-5 w-5 text-red-400" />Revoke Certificate
            </DialogTitle>
            <DialogDescription className="text-slate-400 pt-2">
              You are about to permanently revoke <span className="text-white font-medium">{confirmCert?.title || "this certificate"}</span>. This action calls <code className="text-red-300 text-xs">revokeCertificate()</code> on-chain and <strong className="text-white">cannot be undone</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-300 flex gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            Your wallet will prompt you to sign and pay gas for this transaction.
          </div>
          <DialogFooter className="gap-2 pt-2">
            <Button variant="ghost" onClick={cancelRevoke} className="text-slate-400 hover:text-white">Cancel</Button>
            <Button onClick={() => void confirmRevoke()} className="bg-red-600 hover:bg-red-700 text-white gap-2">
              <ShieldOff className="h-4 w-4" />Confirm Revoke
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}