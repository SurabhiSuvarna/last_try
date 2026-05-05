import { useState } from 'react';
import {
  Bot,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Loader2,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  ShieldAlert,
  ShieldX,
  UserCog,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { API_BASE_URL } from '@/lib/apiConfig';
import { getAuthTokenFromStorage } from '@/services/sessionStorage';

// ─── Types ────────────────────────────────────────────────────────────────────

interface RequirementResult {
  requirement: string;
  status: 'FULFILLED' | 'NEEDS_REVIEW' | 'NO_PROOF';
  confidence: number;
  reasoning: string;
  evidence?: string;
}

interface VerificationAgentReport {
  verification_id: string;
  overall_status: 'FULFILLED' | 'PARTIALLY_FULFILLED' | 'NEEDS_REVIEW' | 'INSUFFICIENT';
  overall_confidence: number;
  requirements: RequirementResult[];
  summary: string;
  escalate_to_human: boolean;
  escalation_reason?: string;
  analyzed_at: string;
}

interface Props {
  verificationId: string;
  /** Called after agent runs — parent can auto-update its UI */
  onComplete?: (report: VerificationAgentReport) => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function authHeaders() {
  const token = getAuthTokenFromStorage();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function confidenceColor(confidence: number) {
  if (confidence >= 0.75) return 'text-green-500';
  if (confidence >= 0.5) return 'text-amber-500';
  return 'text-red-500';
}

function confidenceBar(confidence: number) {
  const pct = Math.round(confidence * 100);
  const color =
    confidence >= 0.75
      ? 'bg-green-500'
      : confidence >= 0.5
      ? 'bg-amber-500'
      : 'bg-red-500';
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
        <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className={`text-xs font-mono font-semibold ${confidenceColor(confidence)}`}>
        {pct}%
      </span>
    </div>
  );
}

const STATUS_CONFIG = {
  FULFILLED: {
    icon: CheckCircle2,
    color: 'text-green-500',
    bg: 'bg-green-500/10 border-green-500/20',
    label: 'Fulfilled',
  },
  NEEDS_REVIEW: {
    icon: AlertTriangle,
    color: 'text-amber-500',
    bg: 'bg-amber-500/10 border-amber-500/20',
    label: 'Needs Review',
  },
  NO_PROOF: {
    icon: XCircle,
    color: 'text-red-500',
    bg: 'bg-red-500/10 border-red-500/20',
    label: 'No Proof',
  },
};

const OVERALL_CONFIG = {
  FULFILLED: {
    icon: ShieldCheck,
    color: 'text-green-500',
    bg: 'bg-green-500/10 border-green-500/30',
    label: 'All Requirements Fulfilled',
  },
  PARTIALLY_FULFILLED: {
    icon: ShieldAlert,
    color: 'text-amber-500',
    bg: 'bg-amber-500/10 border-amber-500/30',
    label: 'Partially Fulfilled',
  },
  NEEDS_REVIEW: {
    icon: ShieldAlert,
    color: 'text-amber-500',
    bg: 'bg-amber-500/10 border-amber-500/30',
    label: 'Needs Review',
  },
  INSUFFICIENT: {
    icon: ShieldX,
    color: 'text-red-500',
    bg: 'bg-red-500/10 border-red-500/30',
    label: 'Insufficient Evidence',
  },
};

// ─── Requirement Row ──────────────────────────────────────────────────────────

function RequirementRow({ result }: { result: RequirementResult }) {
  const [expanded, setExpanded] = useState(false);
  const cfg = STATUS_CONFIG[result.status];
  const Icon = cfg.icon;

  return (
    <div className={`rounded-md border p-3 space-y-2 ${cfg.bg}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 flex-1 min-w-0">
          <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${cfg.color}`} />
          <p className="text-sm font-medium leading-tight">{result.requirement}</p>
        </div>
        <Badge
          variant="outline"
          className={`text-xs shrink-0 ${cfg.color} border-current`}
        >
          {cfg.label}
        </Badge>
      </div>

      {confidenceBar(result.confidence)}

      <p className="text-xs text-muted-foreground leading-relaxed">{result.reasoning}</p>

      {result.evidence && (
        <div>
          <button
            onClick={() => setExpanded(!expanded)}
            className="flex items-center gap-1 text-xs text-primary hover:underline"
          >
            {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            {expanded ? 'Hide' : 'Show'} evidence
          </button>
          {expanded && (
            <blockquote className="mt-1.5 border-l-2 border-primary/40 pl-3 text-xs text-muted-foreground italic leading-relaxed">
              "{result.evidence}"
            </blockquote>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Main Panel ───────────────────────────────────────────────────────────────

export function VerificationAgentPanel({ verificationId, onComplete }: Props) {
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<VerificationAgentReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runAgent = async () => {
    setLoading(true);
    setError(null);
    setReport(null);

    try {
      const res = await fetch(
        `${API_BASE_URL}/verification-agent/${verificationId}/analyze`,
        { method: 'POST', headers: authHeaders() },
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.message || 'Agent analysis failed');
      }
      const data: VerificationAgentReport = await res.json();
      setReport(data);
      onComplete?.(data);
    } catch (err: any) {
      setError(err?.message ?? 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  // ── Not yet run ────────────────────────────────────────────────────────────
  if (!report && !loading) {
    return (
      <div className="rounded-md border border-dashed border-primary/30 bg-primary/5 p-4">
        <div className="flex items-center gap-3">
          <div className="rounded-full bg-primary/10 p-2">
            <Bot className="h-4 w-4 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium">Verification Agent</p>
            <p className="text-xs text-muted-foreground">
              Automatically analyze the uploaded document against requirements using AI.
            </p>
          </div>
          <Button size="sm" onClick={runAgent} className="gap-1.5 shrink-0">
            <Zap className="h-3.5 w-3.5" />
            Run Agent
          </Button>
        </div>
        {error && (
          <p className="mt-3 text-xs text-destructive flex items-center gap-1.5">
            <XCircle className="h-3.5 w-3.5" />
            {error}
          </p>
        )}
      </div>
    );
  }

  // ── Loading ────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="rounded-md border border-primary/20 bg-primary/5 p-4">
        <div className="flex items-center gap-3">
          <Loader2 className="h-4 w-4 text-primary animate-spin shrink-0" />
          <div>
            <p className="text-sm font-medium">Agent analyzing document…</p>
            <p className="text-xs text-muted-foreground">
              Extracting text, evaluating requirements, computing confidence scores.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // ── Report ─────────────────────────────────────────────────────────────────
  if (!report) return null;

  const overallCfg = OVERALL_CONFIG[report.overall_status];
  const OverallIcon = overallCfg.icon;

  return (
    <div className="rounded-md border border-primary/20 space-y-3 overflow-hidden">
      {/* Header */}
      <div className={`p-3 border-b flex items-center gap-3 ${overallCfg.bg}`}>
        <div className="rounded-full bg-background/60 p-1.5">
          <Bot className="h-3.5 w-3.5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <OverallIcon className={`h-4 w-4 ${overallCfg.color}`} />
            <p className={`text-sm font-semibold ${overallCfg.color}`}>{overallCfg.label}</p>
            <span className={`text-xs font-mono ${confidenceColor(report.overall_confidence)}`}>
              {Math.round(report.overall_confidence * 100)}% overall
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{report.summary}</p>
        </div>
        <Button
          size="sm"
          variant="ghost"
          className="shrink-0 h-7 px-2 text-xs"
          onClick={runAgent}
        >
          Re-run
        </Button>
      </div>

      {/* Escalation banner */}
      {report.escalate_to_human && (
        <div className="mx-3 rounded-md border border-amber-500/30 bg-amber-500/10 p-2.5 flex items-start gap-2">
          <UserCog className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-semibold text-amber-500">Escalated to Human Agent</p>
            <p className="text-xs text-muted-foreground mt-0.5">{report.escalation_reason}</p>
          </div>
        </div>
      )}

      {/* Requirement results */}
      {report.requirements.length > 0 && (
        <div className="px-3 pb-3 space-y-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Requirements ({report.requirements.length})
          </p>
          {report.requirements.map((r, i) => (
            <RequirementRow key={i} result={r} />
          ))}
        </div>
      )}

      {/* Footer */}
      <div className="px-3 pb-3">
        <p className="text-xs text-muted-foreground">
          Analyzed {new Date(report.analyzed_at).toLocaleString()}
        </p>
      </div>
    </div>
  );
}