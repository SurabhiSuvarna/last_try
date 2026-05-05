import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, RefreshCw, X, ExternalLink } from 'lucide-react';

// ─── Constants ────────────────────────────────────────────────────────────────

const TEMPORAL_BASES = [
  import.meta.env.VITE_TEMPORAL_API_URL ?? 'http://localhost:3001',
  'http://127.0.0.1:3001',
];

// ─── Types ────────────────────────────────────────────────────────────────────

interface ResumeClaim {
  claim_type: string;
  value: string;
  status: string;
}

interface ResumeVerification {
  claims?: ResumeClaim[];
  trust_score?: number;
  verdict?: string;
  verified?: number;
  unverified?: number;
}

interface RiskFlag {
  flag_type: string;
  severity: 'high' | 'medium' | 'low';
  description: string;
}

interface ConfidenceAssessment {
  overall?: number;
  data_completeness?: number;
  source_diversity?: number;
}

interface HitlStatus {
  requires_review?: boolean;
  reviewed_by?: string;
}

interface PersonaReport {
  entity_id: string;
  generated_at?: string;
  trust_score?: number;
  overall_confidence?: number;
  verdict?: string;
  requires_review?: boolean;
  risk_flag_count?: number;
  resume_verification?: ResumeVerification;
  risk_flags?: RiskFlag[];
  confidence_assessment?: ConfidenceAssessment;
  hitl_status?: HitlStatus;
  career_summary?: string;
  skills_summary?: string;
  research_summary?: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function callTemporal(path: string): Promise<any> {
  let lastErr: Error | null = null;
  for (const base of TEMPORAL_BASES) {
    try {
      const res = await fetch(`${base}${path}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e: any) {
      lastErr = e instanceof Error ? e : new Error(String(e));
    }
  }
  throw lastErr || new Error('Unable to reach Temporal server');
}

function formatScore(score?: number | null): string {
  if (score == null) return 'N/A';
  return `${Math.round(score * 100)}%`;
}

function trustLevel(score?: number | null): 'high' | 'medium' | 'low' | 'na' {
  if (score == null) return 'na';
  if (score >= 0.75) return 'high';
  if (score >= 0.50) return 'medium';
  return 'low';
}

const TRUST_STYLES = {
  high:   { circle: 'bg-green-100 text-green-800',  bar: '#16a34a', flag: 'border-l-green-500 bg-green-50' },
  medium: { circle: 'bg-yellow-100 text-yellow-800', bar: '#ca8a04', flag: 'border-l-yellow-500 bg-yellow-50' },
  low:    { circle: 'bg-red-100 text-red-800',       bar: '#dc2626', flag: 'border-l-red-500 bg-red-50' },
  na:     { circle: 'bg-gray-100 text-gray-600',     bar: '#9ca3af', flag: 'border-l-gray-400 bg-gray-50' },
};

const CLAIM_PILL: Record<string, string> = {
  employment: 'bg-blue-100 text-blue-800',
  skill:      'bg-orange-100 text-orange-800',
};

const SEVERITY_STYLES = {
  high:   'border-l-4 border-l-red-500 bg-red-50 dark:bg-red-950/30',
  medium: 'border-l-4 border-l-yellow-500 bg-yellow-50 dark:bg-yellow-950/30',
  low:    'border-l-4 border-l-green-500 bg-green-50 dark:bg-green-950/30',
};

// ─── TrustCircle ─────────────────────────────────────────────────────────────

function TrustCircle({ score, size = 'md' }: { score?: number; size?: 'md' | 'lg' }) {
  const level = trustLevel(score);
  const style = TRUST_STYLES[level];
  const dim = size === 'lg' ? 'w-16 h-16 text-xl' : 'w-13 h-13 text-base';
  return (
    <div className={`rounded-full flex flex-col items-center justify-center flex-shrink-0 ${style.circle} ${dim}`}
      style={{ width: size === 'lg' ? 64 : 52, height: size === 'lg' ? 64 : 52 }}>
      <span className="font-bold leading-none" style={{ fontSize: size === 'lg' ? 20 : 16 }}>{formatScore(score)}</span>
      <span className="text-[9px] mt-0.5 font-semibold tracking-wide">TRUST</span>
    </div>
  );
}

// ─── ReportCard ───────────────────────────────────────────────────────────────

function ReportCard({ report, selected, onClick }: { report: PersonaReport; selected: boolean; onClick: () => void }) {
  const hitl = report.requires_review;
  const date = report.generated_at ? new Date(report.generated_at).toLocaleString() : '—';
  const flags = report.risk_flag_count ?? 0;

  return (
    <div
      onClick={onClick}
      className={`rounded-xl border bg-card p-4 cursor-pointer transition-all hover:shadow-md ${
        selected ? 'border-blue-500 border-2 shadow-md' : 'border-border hover:border-blue-300'
      }`}
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <p className="font-semibold text-sm truncate">{report.entity_id}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{date}</p>
        </div>
        <TrustCircle score={report.trust_score} />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {hitl
          ? <span className="rounded-full bg-yellow-100 text-yellow-800 px-2.5 py-0.5 text-[11px] font-semibold">⚠️ HITL Review</span>
          : <span className="rounded-full bg-green-100 text-green-800 px-2.5 py-0.5 text-[11px] font-semibold">✅ Approved</span>
        }
        {report.verdict && (
          <span className="rounded-full bg-blue-100 text-blue-800 px-2.5 py-0.5 text-[11px] font-semibold">{report.verdict}</span>
        )}
        {flags > 0
          ? <span className="rounded-full bg-red-100 text-red-800 px-2.5 py-0.5 text-[11px] font-semibold">🚩 {flags} flag{flags > 1 ? 's' : ''}</span>
          : <span className="rounded-full bg-green-100 text-green-800 px-2.5 py-0.5 text-[11px] font-semibold">No flags</span>
        }
        <span className="rounded-full bg-muted text-foreground px-2.5 py-0.5 text-[11px] font-semibold">
          conf: {formatScore(report.overall_confidence)}
        </span>
      </div>
    </div>
  );
}

// ─── DetailPanel ─────────────────────────────────────────────────────────────

function DetailPanel({ report, onClose }: { report: PersonaReport; onClose: () => void }) {
  const rv = report.resume_verification;
  const claims = rv?.claims ?? [];
  const score = rv?.trust_score ?? report.trust_score;
  const level = trustLevel(score);
  const barColor = TRUST_STYLES[level].bar;
  const hitl = report.hitl_status?.requires_review;

  return (
    <div className="rounded-2xl border border-border bg-card p-6 space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">📄 Report — {report.entity_id}</h2>
        <button
          onClick={onClose}
          className="flex items-center gap-1.5 text-sm border border-border rounded-lg px-3 py-1.5 hover:bg-muted transition-colors"
        >
          <X className="h-3.5 w-3.5" /> Close
        </button>
      </div>

      {/* Trust Score */}
      <section>
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-3 pb-2 border-b border-border">Resume Trust Score</p>
        <div className="flex items-center gap-4 mb-3">
          <TrustCircle score={score} size="lg" />
          <div className="flex-1">
            <p className="text-sm font-semibold mb-2" style={{ color: barColor }}>
              {rv?.verdict || report.verdict || 'N/A'}
            </p>
            <div className="h-2.5 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.round((score ?? 0) * 100)}%`, background: barColor }}
              />
            </div>
            <p className="text-xs text-muted-foreground mt-1.5">
              {rv?.verified ?? 0} verified &nbsp;·&nbsp; {rv?.unverified ?? 0} unverified &nbsp;·&nbsp; {claims.length} total claims
            </p>
          </div>
        </div>
      </section>

      {/* Claim Verification */}
      <section>
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-3 pb-2 border-b border-border">Claim Verification (Resume vs OSINT Graph)</p>
        {claims.length > 0 ? (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border bg-blue-500">
                  {['Type', 'Claim', 'Status'].map(h => (
                    <th key={h} className="text-left px-3 py-2 text-white font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {claims.map((c, i) => (
                  <tr key={i} className="border-b border-border/50 last:border-0 hover:bg-muted/20 transition-colors">
                    <td className="px-3 py-2">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${CLAIM_PILL[c.claim_type] ?? 'bg-muted text-foreground'}`}>
                        {c.claim_type}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono">{c.value}</td>
                    <td className="px-3 py-2">{c.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground italic">No claims extracted.</p>
        )}
      </section>

      {/* Confidence Assessment */}
      <section>
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-3 pb-2 border-b border-border">Confidence Assessment</p>
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Overall', value: report.confidence_assessment?.overall },
            { label: 'Data Completeness', value: report.confidence_assessment?.data_completeness },
            { label: 'Source Diversity', value: report.confidence_assessment?.source_diversity },
          ].map(({ label, value }) => (
            <div key={label} className="rounded-xl bg-muted/30 border border-border p-3 text-center">
              <p className="text-2xl font-bold text-blue-500 font-mono">{formatScore(value)}</p>
              <p className="text-[10px] text-muted-foreground mt-1">{label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Risk Flags */}
      <section>
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-3 pb-2 border-b border-border">Risk Flags</p>
        {report.risk_flags && report.risk_flags.length > 0 ? (
          <div className="space-y-2">
            {report.risk_flags.map((f, i) => (
              <div key={i} className={`rounded-lg px-4 py-3 ${SEVERITY_STYLES[f.severity]}`}>
                <p className="text-sm font-semibold">{f.flag_type} — {f.severity.toUpperCase()}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{f.description}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground italic">✅ No risk flags.</p>
        )}
      </section>

      {/* HITL Status */}
      <section>
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-3 pb-2 border-b border-border">HITL Status</p>
        <div className={`rounded-lg px-4 py-3 border-l-4 ${hitl ? 'border-l-yellow-500 bg-yellow-50 dark:bg-yellow-950/30' : 'border-l-green-500 bg-green-50 dark:bg-green-950/30'}`}>
          <p className="text-sm font-semibold">{hitl ? '⚠️ Requires Human Review' : '✅ No Review Required'}</p>
          {report.hitl_status?.reviewed_by && (
            <p className="text-xs text-muted-foreground mt-0.5">Reviewed by: {report.hitl_status.reviewed_by}</p>
          )}
        </div>
      </section>

      {/* Career Summary */}
      {report.career_summary && (
        <section>
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-3 pb-2 border-b border-border">Career Summary</p>
          <div className="rounded-lg bg-blue-50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900 p-4 text-sm leading-relaxed whitespace-pre-wrap">
            {report.career_summary}
          </div>
        </section>
      )}

      {/* Skills Summary */}
      {report.skills_summary && (
        <section>
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-3 pb-2 border-b border-border">Skills Summary</p>
          <div className="rounded-lg bg-blue-50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900 p-4 text-sm leading-relaxed whitespace-pre-wrap">
            {report.skills_summary}
          </div>
        </section>
      )}

      {/* Research Summary */}
      {report.research_summary && (
        <section>
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-3 pb-2 border-b border-border">Research Summary</p>
          <div className="rounded-lg bg-blue-50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900 p-4 text-sm leading-relaxed whitespace-pre-wrap">
            {report.research_summary}
          </div>
        </section>
      )}

    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function PersonaReportsPage() {
  const navigate = useNavigate();
  const [reports, setReports] = useState<PersonaReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('Loading…');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailReport, setDetailReport] = useState<PersonaReport | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setStatus('Loading…');
    try {
      const data: PersonaReport[] = await callTemporal('/reports');
      setReports(data);
      if (data.length === 0) {
        setStatus('No reports found. Run: node scripts/seed-phase3-fixtures.js');
      } else {
        setStatus(`${data.length} report${data.length > 1 ? 's' : ''} found.`);
      }
    } catch (err: any) {
      setStatus(`❌ ${err.message} — is the Temporal server running?`);
    } finally {
      setLoading(false);
    }
  }, []);

  const showDetail = useCallback(async (entityId: string) => {
    setSelectedId(entityId);
    setDetailLoading(true);
    try {
      const report: PersonaReport = await callTemporal(`/reports/${entityId}`);
      setDetailReport(report);
    } catch (err: any) {
      setStatus(`❌ Failed to load report: ${err.message}`);
    } finally {
      setDetailLoading(false);
    }
    // Scroll to detail smoothly
    setTimeout(() => {
      document.getElementById('detail-panel')?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  }, []);

  function closeDetail() {
    setSelectedId(null);
    setDetailReport(null);
  }

  useEffect(() => { loadReports(); }, [loadReports]);

  // ─── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="mx-auto max-w-7xl space-y-4 py-4 px-4">

      {/* Top bar */}
      <div className="flex items-center gap-3 flex-wrap">
        <button
          onClick={() => navigate('/background-check/graph')}
          className="flex items-center gap-1.5 text-sm border border-border rounded-lg px-3 py-1.5 hover:bg-muted transition-colors"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Graph
        </button>
        <button
          onClick={() => navigate('/background-check')}
          className="flex items-center gap-1.5 text-sm font-semibold bg-blue-500 text-white rounded-lg px-3 py-1.5 hover:bg-blue-600 transition-colors"
        >
          <ExternalLink className="h-4 w-4" /> Background Intelligence
        </button>
        <div className="flex-1 min-w-[200px]">
          <h1 className="text-2xl font-bold">📋 Persona Reports</h1>
          <p className="text-sm text-muted-foreground">Resume verification results from the synthesis pipeline</p>
        </div>
      </div>

      {/* Refresh + status */}
      <div className="flex items-center gap-3">
        <button
          onClick={loadReports}
          disabled={loading}
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-500 hover:bg-blue-600 text-white text-sm font-semibold transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Refreshing…' : '🔄 Refresh Reports'}
        </button>
        <p className="text-sm text-muted-foreground">{status}</p>
      </div>

      {/* Report cards grid */}
      {reports.length === 0 && !loading ? (
        <div className="text-center py-16 text-muted-foreground text-sm border border-border rounded-xl bg-card">
          No reports yet. Run: <code className="font-mono text-xs bg-muted px-1.5 py-0.5 rounded">node scripts/seed-phase3-fixtures.js</code>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {reports.map(r => (
            <ReportCard
              key={r.entity_id}
              report={r}
              selected={selectedId === r.entity_id}
              onClick={() => showDetail(r.entity_id)}
            />
          ))}
        </div>
      )}

      {/* Detail panel */}
      {detailLoading && (
        <div className="text-center py-8 text-muted-foreground text-sm flex items-center justify-center gap-2">
          <RefreshCw className="h-4 w-4 animate-spin" /> Loading report…
        </div>
      )}

      {detailReport && !detailLoading && (
        <div id="detail-panel">
          <DetailPanel report={detailReport} onClose={closeDetail} />
        </div>
      )}

    </div>
  );
}
