// import { useState } from "react";
// import { useWalletAccount } from "@/hooks/useWalletAccount";
// import { Check, Copy, ExternalLink, Share2, Loader2, ShieldAlert } from "lucide-react";
// import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
// import { EmptyState } from "@/components/ui/empty-state";
// import { ErrorState } from "@/components/ui/error-state";
// import { Button } from "@/components/ui/button";
// import { useCertificates, useGenerateShareLink } from "@/hooks/useCertificates";

// export default function SeeCertificates() {
//   const { address } = useWalletAccount();
//   const [copiedId, setCopiedId] = useState<string | null>(null);

//   const certificatesQuery = useCertificates(address);
//   const shareLinkMutation = useGenerateShareLink(address);

//   const copyToClipboard = (text: string, assetId: string) => {
//     navigator.clipboard.writeText(text);
//     setCopiedId(assetId);
//     window.setTimeout(() => setCopiedId(null), 2000);
//   };

//   if (!address) {
//     return (
//       <EmptyState
//         title="Wallet disconnected"
//         description="Please connect your wallet to view and manage your issued certificates."
//       />
//     );
//   }

//   if (certificatesQuery.isLoading) {
//     return (
//       <div className="flex h-[400px] flex-col items-center justify-center gap-3">
//         <Loader2 className="h-8 w-8 animate-spin text-primary" />
//         <p className="text-sm font-medium text-muted-foreground">Loading your credentials...</p>
//       </div>
//     );
//   }

//   if (certificatesQuery.isError) {
//     return (
//       <ErrorState
//         message="Unable to load certificates. Please try again."
//         onRetry={() => void certificatesQuery.refetch()}
//       />
//     );
//   }

//   const certificates = certificatesQuery.data || [];

//   if (!certificates.length) {
//     return (
//       <EmptyState
//         title="No Certificates Found"
//         description="You have not issued or received any certificates yet."
//       />
//     );
//   }

//   return (
//     <div className="space-y-6 max-w-7xl mx-auto">
//       <div className="animate-fade-in relative z-10">
//         <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight text-white">Your Certificates</h2>
//         <p className="text-muted-foreground mt-2 text-lg">Manage your credentials and share them securely.</p>
//       </div>

//       <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 animate-fade-in relative z-10" style={{ animationDelay: "100ms" }}>
//         {certificates.map((certificate) => (
//           <Card key={certificate.asset_id} variant="glass" className="flex flex-col h-full transition-all duration-300 hover:shadow-2xl hover:bg-white/5 border-white/10">
//             <CardHeader className="pb-4">
//               <div className="flex items-start justify-between gap-2">
//                 <CardTitle className="text-xl leading-tight line-clamp-2 text-white">{certificate.title}</CardTitle>
//                 {certificate.type && (
//                   <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
//                     {certificate.type}
//                   </span>
//                 )}
//               </div>
//               <p className="text-xs text-muted-foreground mt-2">
//                 Issued {new Date(certificate.created_at).toLocaleDateString()}
//               </p>
//             </CardHeader>
//             <CardContent className="flex-1 pb-4">
//               <div className="space-y-4">
//                 <div>
//                   <p className="text-xs font-medium text-muted-foreground mb-1.5 flex items-center gap-1.5 mt-2">
//                     <Share2 className="h-3.5 w-3.5" />
//                     Secure Share Link
//                   </p>
//                   {certificate.share_link ? (
//                     <div className="flex items-center gap-1 w-full relative">
//                       <div className="flex-1 bg-background/50 backdrop-blur-sm border border-white/10 rounded-md px-3 py-2 text-xs truncate font-mono text-muted-foreground shadow-inner">
//                         {certificate.share_link}
//                       </div>
//                       <Button
//                         variant="ghost"
//                         size="icon"
//                         className="h-8 w-8 shrink-0 hover:bg-white/10"
//                         onClick={() => copyToClipboard(certificate.share_link || "", certificate.asset_id)}
//                         title="Copy link"
//                       >
//                         {copiedId === certificate.asset_id ? (
//                           <Check className="h-4 w-4 text-success" />
//                         ) : (
//                           <Copy className="h-4 w-4 text-muted-foreground" />
//                         )}
//                       </Button>
//                     </div>
//                   ) : (
//                     <Button
//                       variant="outline"
//                       size="sm"
//                       className="w-full text-xs h-8 bg-muted/30"
//                       onClick={() => shareLinkMutation.mutate(certificate.asset_id)}
//                       disabled={shareLinkMutation.isPending}
//                     >
//                       {shareLinkMutation.isPending ? (
//                         <><Loader2 className="h-3 w-3 mr-2 animate-spin" /> Generating...</>
//                       ) : "Generate Link"}
//                     </Button>
//                   )}
//                 </div>
//               </div>
//             </CardContent>
//             {certificate.share_token && (
//               <CardFooter className="pt-0 pb-4">
//                 <Button
//                   variant="secondary"
//                   className="w-full gap-2 text-xs h-10 bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 backdrop-blur-sm shadow-sm transition-all"
//                   asChild
//                 >
//                   <a href={`/certificates/${certificate.share_token}`} target="_blank" rel="noreferrer">
//                     <ExternalLink className="h-3.5 w-3.5" />
//                     View Details
//                   </a>
//                 </Button>
//               </CardFooter>
//             )}
//           </Card>
//         ))}
//       </div>
//     </div>
//   );
// }


import { useEffect, useState } from "react";
import { useAccount } from "wagmi";
import { Card, CardContent } from "@/components/ui/card";
import {
  Loader2, Copy, Check, Share2, Eye, FileCheck2,
  GraduationCap, Briefcase, Trophy, Shield, BookOpen, HelpCircle,
  TrendingUp, Sparkles, AlertCircle
} from "lucide-react";
import { apiService } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

// ─── API base URL ─────────────────────────────────────────────────────────────
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4001/api';

interface Certificate {
  asset_id: string;
  title: string;
  encrypted_cid: string;
  created_at: string;
  type: string | null;
  share_token: string | null;
  share_link?: string;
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

// ─── Certificate type config ──────────────────────────────────────────────────
const TYPE_CONFIG: Record<string, {
  label: string;
  icon: React.ReactNode;
  bg: string;
  text: string;
  border: string;
}> = {
  education: {
    label: "Education",
    icon: <GraduationCap className="h-4 w-4" />,
    bg: "bg-blue-500/10",
    text: "text-blue-400",
    border: "border-blue-500/20",
  },
  employment: {
    label: "Employment",
    icon: <Briefcase className="h-4 w-4" />,
    bg: "bg-purple-500/10",
    text: "text-purple-400",
    border: "border-purple-500/20",
  },
  competition: {
    label: "Competition",
    icon: <Trophy className="h-4 w-4" />,
    bg: "bg-amber-500/10",
    text: "text-amber-400",
    border: "border-amber-500/20",
  },
  compliance: {
    label: "Compliance",
    icon: <Shield className="h-4 w-4" />,
    bg: "bg-red-500/10",
    text: "text-red-400",
    border: "border-red-500/20",
  },
  skill: {
    label: "Skill",
    icon: <BookOpen className="h-4 w-4" />,
    bg: "bg-teal-500/10",
    text: "text-teal-400",
    border: "border-teal-500/20",
  },
  unknown: {
    label: "Certificate",
    icon: <HelpCircle className="h-4 w-4" />,
    bg: "bg-gray-500/10",
    text: "text-gray-400",
    border: "border-gray-500/20",
  },
};

function getTypeConfig(type: string | null) {
  if (!type) return TYPE_CONFIG.unknown;
  return TYPE_CONFIG[type.toLowerCase()] || TYPE_CONFIG.unknown;
}

function trustColor(score: number) {
  if (score >= 80) return { bar: "bg-green-400", text: "text-green-400", badge: "bg-green-500/15 text-green-400" };
  if (score >= 50) return { bar: "bg-yellow-400", text: "text-yellow-400", badge: "bg-yellow-500/15 text-yellow-400" };
  return { bar: "bg-red-400", text: "text-red-400", badge: "bg-red-500/15 text-red-400" };
}

function demandColor(demand: string) {
  if (demand === "high") return { text: "text-green-400", bg: "bg-green-500/10 border-green-500/20" };
  if (demand === "medium") return { text: "text-yellow-400", bg: "bg-yellow-500/10 border-yellow-500/20" };
  return { text: "text-red-400", bg: "bg-red-500/10 border-red-500/20" };
}

// Build share link from token
function buildShareLink(token: string | null): string | null {
  if (!token) return null;
  // If token is already a full URL, return as is
  if (token.startsWith("http")) return token;
  // Otherwise build from API base
  const base = (import.meta.env.VITE_APP_URL || window.location.origin);
  return `${base}/view/${token}`;
}

export default function SeeCertificates() {
  const { address } = useAccount();
  const navigate = useNavigate();

  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [generatingLink, setGeneratingLink] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [trustData, setTrustData] = useState<Record<string, any>>({});
  const [expandedTrust, setExpandedTrust] = useState<Record<string, boolean>>({});

  // Market insight state
  const [marketInsight, setMarketInsight] = useState<MarketInsight | null>(null);
  const [marketLoading, setMarketLoading] = useState(false);
  const [marketExpanded, setMarketExpanded] = useState(false);

  useEffect(() => {
    const stored =
      typeof window !== "undefined"
        ? localStorage.getItem("user") || localStorage.getItem("auth_user")
        : null;
    const parsed = stored ? JSON.parse(stored) : undefined;
    const email = parsed?.email || "";

    if (!email && !address) return;

    const load = async () => {
      try {
        const results: Certificate[] = [];

        if (email) {
          const dataByEmail = await apiService.listMyCertificatesByEmail(email);
          if (Array.isArray(dataByEmail)) results.push(...dataByEmail);
        }
        if (address) {
          const dataByWallet = await apiService.listMyCertificatesByWallet(address);
          if (Array.isArray(dataByWallet)) results.push(...dataByWallet);
        }

        const byId = new Map(results.map((c) => [c.asset_id, c]));
        const finalCerts = Array.from(byId.values());

        // Build share_link from share_token if not already present
        const certsWithLinks = finalCerts.map(c => ({
          ...c,
          share_link: c.share_link || buildShareLink(c.share_token),
        }));

        setCertificates(certsWithLinks);
        setLoading(false);

        analyzeCertificates(certsWithLinks);
        fetchMarketInsight(certsWithLinks);
      } catch (err: any) {
        console.error(err);
        setLoadError("Unable to connect to backend. Please ensure the server is running.");
        setCertificates([]);
        setLoading(false);
      }
    };

    load();
  }, [address]);

  const analyzeCertificates = async (certs: Certificate[]) => {
    for (const cert of certs) {
      try {
        const res = await fetch(`${API_BASE}/agents/analyze/${cert.asset_id}`);
        if (res.ok) {
          const data = await res.json();
          const trust = {
            ...(data.explanation || {}),
            highlights: data.highlights || [],
            suppressed: data.suppressed || [],
            signals: data.signals || [],
            severity: data.severity || null,
            primary_message: data.primary_message || null,
            certificate_type: data.type || null,
            required_validations: data.required_validations || [],
          };
          setTrustData((prev) => ({ ...prev, [cert.asset_id]: trust }));
        }
        await new Promise((resolve) => setTimeout(resolve, 800));
      } catch (err) {
        console.error("Trust analysis failed", err);
      }
    }
  };

  const fetchMarketInsight = async (certs: Certificate[]) => {
    if (!certs.length) return;
    setMarketLoading(true);
    try {
      const res = await fetch(`${API_BASE}/agents/market-insight`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          certificates: certs.map(c => ({ title: c.title, type: c.type }))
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

  const copyToClipboard = (text: string, assetId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(assetId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const generateShareLink = async (assetId: string) => {
    const token = localStorage.getItem("authToken");
    setGeneratingLink(assetId);
    try {
      const res = await fetch(
        `${API_BASE}/certificates/${assetId}/generate-share-link`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.ok) {
        const data = await res.json();
        const newShareLink = data.share_link || buildShareLink(data.share_token);
        setCertificates((certs) =>
          certs.map((cert) =>
            cert.asset_id === assetId
              ? { ...cert, share_token: data.share_token, share_link: newShareLink }
              : cert
          )
        );
      }
    } catch (error) {
      console.error("Failed to generate share link:", error);
    } finally {
      setGeneratingLink(null);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <Loader2 className="animate-spin" />
      </div>
    );
  }

  return (
    <div className="container mx-auto mt-24 px-4 mb-8 max-w-3xl">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">My Certificates</h1>
        <Button
          variant="ghost"
          className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/80 hover:text-white text-sm border border-white/10"
          onClick={() => navigate(-1)}
        >
          Back
        </Button>
      </div>

      {certificates.length === 0 ? (
        <p className="text-gray-500">{loadError || "No certificates found."}</p>
      ) : (
        <div className="grid gap-4">

          {/* ── Market Insight Panel ─────────────────────────────────────── */}
          <div className="rounded-xl border border-white/10 overflow-hidden">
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
              <svg
                className={`h-4 w-4 text-gray-400 transition-transform ${marketExpanded ? "rotate-180" : ""}`}
                fill="none" viewBox="0 0 24 24" stroke="currentColor"
              >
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
                    {/* Suited roles */}
                    {marketInsight.suited_roles?.length > 0 && (
                      <div>
                        <p className="text-xs text-gray-500 mb-2">Best suited roles for you</p>
                        <div className="flex flex-wrap gap-2">
                          {marketInsight.suited_roles.map((role) => (
                            <span key={role} className="text-xs px-2.5 py-1 rounded-md bg-blue-500/10 border border-blue-500/20 text-blue-300">
                              {role}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Certificate relevance */}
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
                                  <span className={`text-[10px] px-1.5 py-0.5 rounded border ${dc.bg} ${dc.text}`}>
                                    {cr.market_demand}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Missing trending skills */}
                    {marketInsight.missing_trending_skills?.length > 0 && (
                      <div>
                        <div className="flex items-center gap-1.5 mb-2">
                          <Sparkles className="h-3 w-3 text-amber-400" />
                          <p className="text-xs text-gray-500">Trending skills to consider</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {marketInsight.missing_trending_skills.map((skill) => (
                            <span key={skill} className="text-xs px-2.5 py-1 rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-300">
                              + {skill}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          {/* ── Certificate Cards ────────────────────────────────────────── */}
          {certificates.map((cert) => {
            const trust = trustData[cert.asset_id];
            const certType = trust?.certificate_type || cert.type;
            const typeCfg = getTypeConfig(certType);
            const colors = trustColor(trust?.trust_score ?? 0);
            const isExpanded = expandedTrust[cert.asset_id] ?? false;
            const shareLink = cert.share_link || buildShareLink(cert.share_token);

            const certRelevance = marketInsight?.certificate_relevance?.find(
              cr => cr.title === cert.title
            );

            return (
              <Card key={cert.asset_id} className="hover:shadow-lg transition-shadow border border-white/10">
                <CardContent className="p-0">

                  {/* ── Card Header ─────────────────────────────────────── */}
                  <div className="flex items-start gap-3 p-4 pb-3">
                    <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-500/10 flex items-center justify-center mt-0.5">
                      <FileCheck2 className="h-5 w-5 text-green-400" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-base font-semibold text-white leading-tight truncate">
                        {cert.title || "Untitled Certificate"}
                      </p>

                      <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                        {/* Certificate type badge */}
                        <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium border ${typeCfg.bg} ${typeCfg.text} ${typeCfg.border}`}>
                          {typeCfg.icon}
                          {typeCfg.label}
                        </span>

                        {/* Trust score mini badge */}
                        {trust && (
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium ${colors.badge}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${colors.bar}`} />
                            {trust.trust_score ?? 0}% · {trust.verdict || "Unknown"}
                          </span>
                        )}

                        {/* Market demand badge */}
                        {certRelevance && (
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium border ${demandColor(certRelevance.market_demand).bg} ${demandColor(certRelevance.market_demand).text}`}>
                            <TrendingUp className="h-3 w-3" />
                            {certRelevance.market_demand} demand · {certRelevance.relevance_score}%
                          </span>
                        )}

                        {/* Loading indicator */}
                        {!trust && (
                          <span className="inline-flex items-center gap-1 text-xs text-gray-500">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            Analyzing...
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-white/10" />

                  {/* ── Body ─────────────────────────────────────────────── */}
                  <div className="p-4 space-y-3">

                    {/* View Certificate button */}
                    {shareLink && (
                      <a
                        href={shareLink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 text-white/80 hover:text-white border border-white/10 rounded-lg text-sm transition-colors"
                      >
                        <Eye className="h-4 w-4" />
                        View Certificate
                      </a>
                    )}

                    {/* Share Link — always visible */}
                    <div>
                      <p className="text-sm font-medium text-white mb-2 flex items-center gap-2">
                        <Share2 className="h-4 w-4" />
                        Sharable Link
                      </p>

                      {shareLink ? (
                        <div className="flex gap-2 items-center bg-black/40 p-3 rounded-lg border border-white/10">
                          <input
                            type="text"
                            value={shareLink}
                            readOnly
                            className="flex-1 text-xs bg-transparent border-none outline-none font-mono text-teal-400 overflow-hidden text-ellipsis"
                          />
                          <button
                            onClick={() => copyToClipboard(shareLink, cert.asset_id)}
                            className="p-1.5 hover:bg-white/10 rounded flex-shrink-0 text-white transition-colors"
                            title="Copy link"
                          >
                            {copiedId === cert.asset_id
                              ? <Check className="h-4 w-4 text-green-400" />
                              : <Copy className="h-4 w-4" />}
                          </button>
                          <a
                            href={shareLink}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 hover:bg-white/10 rounded flex-shrink-0 text-white transition-colors"
                            title="Open link"
                          >
                            <Eye className="h-4 w-4" />
                          </a>
                        </div>
                      ) : (
                        <button
                          onClick={() => generateShareLink(cert.asset_id)}
                          disabled={generatingLink === cert.asset_id}
                          className="text-sm px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-lg disabled:bg-gray-600 transition-colors"
                        >
                          {generatingLink === cert.asset_id ? (
                            <><Loader2 className="inline h-3 w-3 mr-2 animate-spin" />Generating...</>
                          ) : "Generate Share Link"}
                        </button>
                      )}
                    </div>

                    {/* ── AI Trust Panel ──────────────────────────────────── */}
                    {trust && (
                      <div className="rounded-xl border border-white/10 overflow-hidden">

                        <button
                          onClick={() => setExpandedTrust(prev => ({ ...prev, [cert.asset_id]: !isExpanded }))}
                          className="w-full flex items-center justify-between p-3 bg-white/5 hover:bg-white/8 transition-colors"
                        >
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            <span className="text-sm font-medium text-white">Certificate verification</span>
                            <span className={`text-xs font-medium px-2 py-0.5 rounded-md ${colors.badge}`}>
                              {trust.verdict || "Unknown"}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 ml-3">
                            <div className="w-24 h-1.5 bg-white/10 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${colors.bar}`}
                                style={{ width: `${trust.trust_score ?? 0}%` }}
                              />
                            </div>
                            <span className={`text-sm font-semibold min-w-[38px] text-right ${colors.text}`}>
                              {trust.trust_score ?? 0}%
                            </span>
                            <svg
                              className={`h-4 w-4 text-gray-400 transition-transform ${isExpanded ? "rotate-180" : ""}`}
                              fill="none" viewBox="0 0 24 24" stroke="currentColor"
                            >
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                            </svg>
                          </div>
                        </button>

                        {isExpanded && (
                          <div className="p-3 border-t border-white/10 space-y-3">

                            {/* Certificate type */}
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-gray-500">Certificate type</span>
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium border ${typeCfg.bg} ${typeCfg.text} ${typeCfg.border}`}>
                                {typeCfg.icon}
                                {typeCfg.label}
                              </span>
                            </div>

                            {/* Signals */}
                            {Array.isArray(trust.signals) && trust.signals.length > 0 && (
                              <div>
                                <p className="text-xs text-gray-500 mb-1.5">Verification signals</p>
                                <div className="flex flex-col gap-1">
                                  {trust.signals.map((s: any) => (
                                    <div key={s.label} className={`flex items-center gap-2 text-sm ${
                                      s.color === "green" ? "text-green-400"
                                      : s.color === "yellow" ? "text-yellow-400"
                                      : "text-red-400"
                                    }`}>
                                      <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                                        <circle cx="7" cy="7" r="7" fill="currentColor" opacity="0.15"/>
                                        {s.status === "verified"
                                          ? <path d="M4 7l2 2 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                                          : <path d="M5 5l4 4M9 5l-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                                        }
                                      </svg>
                                      {s.label}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Primary message */}
                            {trust.primary_message && (
                              <div className={`text-xs px-3 py-2 rounded-lg ${
                                trust.severity === "success" ? "bg-green-500/10 text-green-300"
                                : trust.severity === "warning" ? "bg-yellow-500/10 text-yellow-300"
                                : "bg-red-500/10 text-red-300"
                              }`}>
                                {trust.primary_message}
                              </div>
                            )}

                            {/* Required validations */}
                            {Array.isArray(trust.required_validations) && trust.required_validations.length > 0 && (
                              <div>
                                <p className="text-xs text-gray-500 mb-1.5">Required validations</p>
                                <div className="flex flex-col gap-1">
                                  {trust.required_validations.map((v: string) => (
                                    <div key={v} className="flex items-center gap-2 text-sm text-blue-400">
                                      <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                                        <circle cx="7" cy="7" r="7" fill="currentColor" opacity="0.15" />
                                        <path d="M7 4v3l2 2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                                      </svg>
                                      {v}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Analysis explanation */}
                            {trust.explanation && (
                              <div className="border-t border-white/10 pt-3">
                                <p className="text-xs text-gray-500 mb-1">Analysis</p>
                                <p className="text-xs text-gray-300 leading-relaxed">
                                  {typeof trust.explanation === "string"
                                    ? trust.explanation
                                    : trust.explanation?.text || trust.explanation?.summary || JSON.stringify(trust.explanation)}
                                </p>
                              </div>
                            )}

                          </div>
                        )}
                      </div>
                    )}

                    {/* Created date */}
                    <p className="text-xs text-gray-600 pt-1">
                      Created: {new Date(cert.created_at).toLocaleString()}
                    </p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}