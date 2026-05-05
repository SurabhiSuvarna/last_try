import { useState, useRef, useEffect, useCallback } from 'react';
import {
  Send, Upload, Bot, User, FileText, Loader2,
  ShieldCheck, ShieldX, AlertTriangle, CheckCircle2,
  XCircle, ChevronDown, ChevronUp, Search, RefreshCw,
  Plus, Trash2, ClipboardList, Clock, Inbox, ArrowRight,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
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

interface AgentReport {
  candidate_email: string;
  documents_analyzed: number;
  overall_status: 'FULFILLED' | 'PARTIALLY_FULFILLED' | 'NEEDS_REVIEW' | 'INSUFFICIENT';
  overall_confidence: number;
  requirements: RequirementResult[];
  summary: string;
  escalate_to_human: boolean;
  escalation_reason?: string;
  analyzed_at: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'agent';
  content: string;
  report?: AgentReport;
  isFile?: boolean;
  fileName?: string;
  pendingRequirements?: string[];
  pendingFileName?: string;
}

interface EscalationItem {
  id: string;
  candidate_email: string;
  requirements: string;
  escalation_reason: string;
  status: 'PENDING' | 'RESOLVED';
  resolution_note?: string;
  created_at: string;
  report: AgentReport;
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

function readLegacyToken(): string {
  if (typeof window === 'undefined') return '';
  const raw = window.localStorage.getItem('certisure_session');
  if (!raw) return '';
  try {
    const parsed = JSON.parse(raw) as { token?: unknown };
    return typeof parsed?.token === 'string' ? parsed.token : '';
  } catch {
    return raw.startsWith('{') || raw.startsWith('[') ? '' : raw;
  }
}

function getToken() { return getAuthTokenFromStorage() ?? readLegacyToken() ?? ''; }

function authHeaders(): HeadersInit {
  const token = getToken();
  return { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
}

async function apiFetch<T>(path: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...opts,
    headers: { ...authHeaders(), ...(opts?.headers ?? {}) },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as any)?.message || `HTTP ${res.status}`);
  }
  return res.json();
}

function extractEmail(text: string): string | null {
  const match = text.match(/[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/);
  return match ? match[0] : null;
}

function parseRequirementsFromText(raw: string): string[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.replace(/^[\s\-•*\d.]+/, '').trim())
    .filter((l) => l.length > 3 && l.length < 300);
  return [...new Set(lines)];
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

// ─── Email Picker ─────────────────────────────────────────────────────────────

function EmailPicker({ emails, onSelect }: { emails: string[]; onSelect: (e: string) => void }) {
  const [search, setSearch] = useState('');
  const filtered = emails.filter((e) => e.toLowerCase().includes(search.toLowerCase()));
  return (
    <div className="rounded-xl border border-border bg-muted/40 p-3 space-y-2 w-full max-w-[88%]">
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Select candidate</p>
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
        <input autoFocus value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search email…"
          className="w-full rounded-lg border border-input bg-background pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-primary" />
      </div>
      <div className="max-h-44 overflow-y-auto space-y-0.5">
        {filtered.length === 0
          ? <p className="text-xs text-muted-foreground text-center py-2">No matches</p>
          : filtered.map((email) => (
            <button key={email} onClick={() => onSelect(email)}
              className="w-full text-left rounded-lg px-3 py-2 text-xs hover:bg-primary/10 hover:text-primary transition-colors font-mono">
              {email}
            </button>
          ))}
      </div>
    </div>
  );
}

// ─── Requirements Review Bubble ───────────────────────────────────────────────

function RequirementsReviewBubble({ fileName, initialRequirements, onConfirm, onDiscard }: {
  fileName: string; initialRequirements: string[];
  onConfirm: (r: string[]) => void; onDiscard: () => void;
}) {
  const [items, setItems] = useState<string[]>(initialRequirements);
  const [newItem, setNewItem] = useState('');
  const [confirmed, setConfirmed] = useState(false);

  function handleAdd() {
    const t = newItem.trim();
    if (!t) return;
    setItems((p) => [...p, t]);
    setNewItem('');
  }

  return (
    <div className="w-full max-w-[88%] rounded-xl border border-border bg-muted/40 overflow-hidden">
      <div className="flex items-center gap-2 px-3 py-2.5 border-b border-border bg-muted/60">
        <ClipboardList className="h-3.5 w-3.5 text-primary shrink-0" />
        <p className="text-xs font-semibold text-foreground truncate flex-1">
          Requirements from <span className="text-primary">{fileName}</span>
        </p>
        <span className="text-xs text-muted-foreground shrink-0">{items.length} item{items.length !== 1 ? 's' : ''}</span>
      </div>
      <div className="p-3 space-y-1.5 max-h-64 overflow-y-auto">
        {items.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-3">No requirements parsed — add them manually below.</p>
        )}
        {items.map((item, i) => (
          <div key={i} className="flex items-start gap-2 group">
            <span className="text-xs text-muted-foreground mt-2 shrink-0 w-4 text-right">{i + 1}.</span>
            <input disabled={confirmed} value={item}
              onChange={(e) => setItems((p) => p.map((x, j) => j === i ? e.target.value : x))}
              className="flex-1 rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60" />
            {!confirmed && (
              <button onClick={() => setItems((p) => p.filter((_, j) => j !== i))}
                className="mt-1.5 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-red-500">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>
      {!confirmed && (
        <div className="flex items-center gap-2 px-3 pb-3">
          <input value={newItem} onChange={(e) => setNewItem(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
            placeholder="Add a requirement…"
            className="flex-1 rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-primary" />
          <button onClick={handleAdd} disabled={!newItem.trim()}
            className="flex items-center gap-1 rounded-lg border border-primary/40 bg-primary/10 px-2.5 py-1.5 text-xs text-primary hover:bg-primary/20 disabled:opacity-40 transition-colors shrink-0">
            <Plus className="h-3 w-3" /> Add
          </button>
        </div>
      )}
      {!confirmed ? (
        <div className="flex items-center gap-2 px-3 pb-3">
          <button onClick={onDiscard} className="text-xs text-muted-foreground hover:text-foreground transition-colors">Discard</button>
          <button
            onClick={() => { setConfirmed(true); onConfirm(items.filter((i) => i.trim())); }}
            disabled={items.filter((i) => i.trim()).length === 0}
            className="ml-auto flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-40 transition-colors">
            <ShieldCheck className="h-3.5 w-3.5" /> Confirm &amp; Verify
          </button>
        </div>
      ) : (
        <div className="px-3 pb-3">
          <p className="text-xs text-muted-foreground flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-green-500" /> Requirements confirmed — running verification…
          </p>
        </div>
      )}
    </div>
  );
}

// ─── Req Card ─────────────────────────────────────────────────────────────────

function ReqCard({ r }: { r: RequirementResult }) {
  const [open, setOpen] = useState(false);
  if (r.status === 'FULFILLED') return (
    <div className="flex items-start gap-2 rounded-lg border border-green-500/20 bg-green-500/10 px-3 py-2.5">
      <CheckCircle2 className="h-3.5 w-3.5 text-green-500 shrink-0 mt-0.5" />
      <p className="text-xs font-medium text-green-700 dark:text-green-400 leading-snug">{r.reasoning || r.requirement}</p>
    </div>
  );
  if (r.status === 'NO_PROOF') return (
    <div className="flex items-start gap-2 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2.5">
      <XCircle className="h-3.5 w-3.5 text-red-500 shrink-0 mt-0.5" />
      <p className="text-xs font-medium text-red-700 dark:text-red-400 leading-snug">No proof — {r.requirement}</p>
    </div>
  );
  return (
    <div className="rounded-lg border border-amber-500/20 bg-amber-500/10 px-3 py-2.5 space-y-1.5">
      <div className="flex items-start gap-2">
        <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5" />
        <p className="text-xs font-medium leading-snug flex-1">{r.requirement}</p>
        <span className="text-xs text-amber-500 shrink-0">Unclear</span>
      </div>
      {r.evidence && (
        <>
          <button onClick={() => setOpen(!open)} className="flex items-center gap-1 text-xs text-primary hover:underline pl-5">
            {open ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            {open ? 'Hide' : 'Show'} evidence
          </button>
          {open && <p className="pl-5 ml-5 text-xs text-muted-foreground italic border-l-2 border-primary/30">"{r.evidence}"</p>}
        </>
      )}
    </div>
  );
}

// ─── Report Bubble ────────────────────────────────────────────────────────────

const OVERALL_CFG = {
  FULFILLED:           { icon: ShieldCheck,   color: 'text-green-500', label: 'All requirements met'  },
  PARTIALLY_FULFILLED: { icon: ShieldCheck,   color: 'text-amber-500', label: 'Partially fulfilled'   },
  NEEDS_REVIEW:        { icon: AlertTriangle, color: 'text-amber-500', label: 'Needs review'          },
  INSUFFICIENT:        { icon: ShieldX,       color: 'text-red-500',   label: 'Insufficient evidence' },
};

function ReportBubble({ report, onEscalated }: {
  report: AgentReport;
  onEscalated?: (item: EscalationItem) => void;
}) {
  const cfg = OVERALL_CFG[report.overall_status];
  const Icon = cfg.icon;
  const fulfilled = report.requirements.filter((r) => r.status === 'FULFILLED').length;
  const [reviewed, setReviewed] = useState(false);
  const [sending, setSending] = useState(false);

  async function requestReview() {
    setSending(true);
    try {
      await apiFetch('/verification-agent/escalate', {
        method: 'POST',
        body: JSON.stringify({
          candidate_email: report.candidate_email,
          requirements: report.requirements
            .filter((r) => r.status !== 'FULFILLED')
            .map((r) => r.requirement)
            .join(', '),
          report,
        }),
      });
      setReviewed(true);
      onEscalated?.({
        id: `local-${Date.now()}`,
        candidate_email: report.candidate_email,
        requirements: report.requirements
          .filter((r) => r.status !== 'FULFILLED')
          .map((r) => r.requirement)
          .join(', '),
        escalation_reason: report.escalation_reason ?? '',
        status: 'PENDING',
        created_at: new Date().toISOString(),
        report,
      });
    } catch { /* stay enabled so HR can retry */ }
    finally { setSending(false); }
  }

  return (
    <div className="space-y-1.5 w-full max-w-[88%]">
      <div className="rounded-xl border border-border bg-muted/40 px-3 py-2.5 flex items-center gap-2">
        <Icon className={`h-4 w-4 shrink-0 ${cfg.color}`} />
        <span className={`text-sm font-semibold ${cfg.color}`}>{cfg.label}</span>
        <span className="text-xs text-muted-foreground ml-auto">{fulfilled}/{report.requirements.length}</span>
      </div>
      {report.requirements.map((r, i) => <ReqCard key={i} r={r} />)}
      <div className="flex items-center justify-between px-1 pt-0.5">
        <p className="text-xs text-muted-foreground">
          {report.documents_analyzed} doc{report.documents_analyzed !== 1 ? 's' : ''} analyzed
        </p>
        {report.escalate_to_human && (
          reviewed
            ? (
              <span className="text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1">
                <AlertTriangle className="h-3 w-3" /> Sent for review
              </span>
            ) : (
              <button onClick={requestReview} disabled={sending}
                className="text-xs text-primary hover:underline flex items-center gap-1 disabled:opacity-50">
                <AlertTriangle className="h-3 w-3" />
                {sending ? 'Sending…' : 'Request human review'}
              </button>
            )
        )}
      </div>
    </div>
  );
}

// ─── Session Bar ──────────────────────────────────────────────────────────────

function SessionBar({ email, onReset }: { email: string; onReset: () => void }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-xs">
      <div className="h-2 w-2 rounded-full bg-green-500" />
      <span className="text-muted-foreground">Candidate:</span>
      <span className="font-mono font-semibold text-foreground truncate">{email}</span>
      <button onClick={onReset}
        className="ml-auto flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors shrink-0">
        <RefreshCw className="h-3 w-3" /> Switch
      </button>
    </div>
  );
}

// ─── Escalation Card (pending) ────────────────────────────────────────────────

function EscalationCard({ item, onResolved }: {
  item: EscalationItem;
  onResolved: (id: string, note: string) => void;
}) {
  const [note, setNote] = useState('');
  const [resolving, setResolving] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const unmet = item.report?.requirements?.filter((r) => r.status !== 'FULFILLED') ?? [];

  async function resolve() {
    setResolving(true);
    try {
      await apiFetch(`/verification-agent/escalations/${item.id}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ note }),
      });
      onResolved(item.id, note);
    } catch { setResolving(false); }
  }

  return (
    <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-mono text-xs font-semibold truncate">{item.candidate_email}</p>
          <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
            <Clock className="h-3 w-3 shrink-0" />{timeAgo(item.created_at)}
          </p>
        </div>
        <span className="shrink-0 text-xs rounded-full px-2 py-0.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
          Pending
        </span>
      </div>

      <div className="text-xs text-muted-foreground leading-relaxed">
        <span className="text-foreground font-medium">Couldn't verify: </span>{item.requirements}
      </div>

      {unmet.length > 0 && (
        <div>
          <button onClick={() => setExpanded(!expanded)}
            className="flex items-center gap-1 text-xs text-primary hover:underline">
            {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            {expanded ? 'Hide' : 'Show'} details ({unmet.length})
          </button>
          {expanded && (
            <div className="mt-1.5 space-y-1">
              {unmet.map((r, i) => (
                <div key={i} className={`rounded-lg px-2.5 py-1.5 text-xs border ${
                  r.status === 'NO_PROOF'
                    ? 'border-red-500/20 bg-red-500/10 text-red-700 dark:text-red-400'
                    : 'border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-400'
                }`}>
                  {r.requirement}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex gap-1.5">
        <input value={note} onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && resolve()}
          placeholder="Add a note… (optional)"
          className="flex-1 rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-primary min-w-0" />
        <button onClick={resolve} disabled={resolving}
          className="shrink-0 flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors">
          <CheckCircle2 className="h-3 w-3" />{resolving ? 'Saving…' : 'Resolve'}
        </button>
      </div>
    </div>
  );
}

// ─── Resolved Card ────────────────────────────────────────────────────────────

function ResolvedCard({ item }: { item: EscalationItem }) {
  return (
    <div className="rounded-xl border border-green-500/15 bg-green-500/5 p-3 space-y-1.5 opacity-75">
      <div className="flex items-center justify-between gap-2">
        <p className="font-mono text-xs font-semibold truncate">{item.candidate_email}</p>
        <span className="shrink-0 text-xs rounded-full px-2 py-0.5 bg-green-500/10 text-green-600 dark:text-green-400 border border-green-500/20">
          Resolved
        </span>
      </div>
      <p className="text-xs text-muted-foreground truncate">{item.requirements}</p>
      {item.resolution_note && (
        <div className="flex items-start gap-1.5 text-xs text-foreground">
          <ArrowRight className="h-3 w-3 text-green-500 shrink-0 mt-0.5" />
          <span>{item.resolution_note}</span>
        </div>
      )}
      <p className="text-xs text-muted-foreground flex items-center gap-1">
        <Clock className="h-3 w-3" />{timeAgo(item.created_at)}
      </p>
    </div>
  );
}

// ─── Escalation Feed (right panel) ───────────────────────────────────────────

function EscalationFeed({ items, onItemResolved }: {
  items: EscalationItem[];
  onItemResolved: (id: string, note: string) => void;
}) {
  const pending = items.filter((i) => i.status === 'PENDING');
  const resolved = items.filter((i) => i.status === 'RESOLVED');

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 pt-4 pb-3 border-b border-border shrink-0">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">Requests & Responses</h2>
          {pending.length > 0 && (
            <span className="text-xs rounded-full px-2 py-0.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-medium">
              {pending.length} pending
            </span>
          )}
        </div>
        <p className="text-xs text-muted-foreground mt-0.5">Escalations for this candidate</p>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {items.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full py-16 space-y-3 text-center">
            <div className="rounded-full border border-border bg-muted/40 p-3">
              <Inbox className="h-5 w-5 text-muted-foreground" />
            </div>
            <p className="text-xs font-medium text-foreground">No requests yet</p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              When the agent can't verify a requirement,<br />click "Request human review" to send it here.
            </p>
          </div>
        )}

        {pending.map((item) => (
          <EscalationCard key={item.id} item={item} onResolved={onItemResolved} />
        ))}

        {pending.length > 0 && resolved.length > 0 && (
          <div className="flex items-center gap-2 py-1">
            <div className="flex-1 h-px bg-border" />
            <span className="text-xs text-muted-foreground">Resolved</span>
            <div className="flex-1 h-px bg-border" />
          </div>
        )}

        {resolved.map((item) => (
          <ResolvedCard key={item.id} item={item} />
        ))}
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

const INIT_MSG: ChatMessage = {
  id: 'init',
  role: 'assistant',
  content: "I'm Certisure's Verification Agent.\n\nI check a candidate's uploaded documents against any requirements you give me — skills, qualifications, background checks, and more.\n\nSay hi to get started! 👋",
};

export default function VerificationAgentPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([INIT_MSG]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeEmail, setActiveEmail] = useState<string | null>(null);
  const [awaitingEmail, setAwaitingEmail] = useState(false);
  const [greeted, setGreeted] = useState(false);
  const [candidateEmails, setCandidateEmails] = useState<string[]>([]);
  const [escalations, setEscalations] = useState<EscalationItem[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Fetch candidate list on mount
  useEffect(() => {
    apiFetch<string[]>('/verification-agent/candidates')
      .then(setCandidateEmails)
      .catch(() => {});
  }, []);

  // Fetch escalations from DB whenever active candidate changes
  // This restores the right panel after a page refresh
  useEffect(() => {
    if (!activeEmail) {
      setEscalations([]);
      return;
    }
    apiFetch<EscalationItem[]>(
      `/verification-agent/escalations?email=${encodeURIComponent(activeEmail)}`,
    )
      .then(setEscalations)
      .catch(() => {});
  }, [activeEmail]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  function addMsg(msg: Omit<ChatMessage, 'id'>) {
    setMessages((prev) => [...prev, { ...msg, id: `${Date.now()}${Math.random()}` }]);
  }

  function resetSession() {
    setActiveEmail(null);
    setAwaitingEmail(true);
    setGreeted(true);
    setEscalations([]);
    setMessages([{ id: 'reset', role: 'assistant', content: 'Session reset. Pick a new candidate.' }]);
  }

  async function runAgent(email: string, requirements: string) {
    try {
      const report = await apiFetch<AgentReport>('/verification-agent/analyze', {
        method: 'POST',
        body: JSON.stringify({ candidate_email: email, requirements }),
      });
      addMsg({ role: 'agent', content: '', report });
    } catch (err: any) {
      addMsg({ role: 'assistant', content: `⚠️ ${err?.message ?? 'Unknown error'}` });
    }
  }

  async function handleEmailSelect(email: string) {
    setActiveEmail(email);
    setAwaitingEmail(false);
    addMsg({ role: 'user', content: email });
    addMsg({
      role: 'assistant',
      content: `**${email}** selected.\n\nWhat do you want to verify? You can type requirements or upload a requirements document.`,
    });
  }

  async function handleRequirementsConfirmed(requirements: string[]) {
    if (!activeEmail) return;
    setLoading(true);
    try { await runAgent(activeEmail, requirements.join('\n')); }
    finally { setLoading(false); }
  }

  function handleRequirementsDiscarded(msgId: string) {
    setMessages((prev) => prev.filter((m) => m.id !== msgId));
    addMsg({ role: 'assistant', content: 'Requirements discarded. Upload a new file or type your requirements.' });
  }

  // Optimistic add to right panel — called immediately when HR clicks "Request human review"
  const handleEscalated = useCallback((item: EscalationItem) => {
    setEscalations((prev) => [item, ...prev]);
  }, []);

  // Optimistic resolve + re-sync from DB so the saved note is always accurate
  function handleItemResolved(id: string, note: string) {
    setEscalations((prev) =>
      prev.map((e) => e.id === id ? { ...e, status: 'RESOLVED', resolution_note: note } : e),
    );
    if (activeEmail) {
      apiFetch<EscalationItem[]>(
        `/verification-agent/escalations?email=${encodeURIComponent(activeEmail)}`,
      )
        .then(setEscalations)
        .catch(() => {});
    }
  }

  async function processMessage(text: string) {
    const isReset = /^(reset|new|switch|change)$/i.test(text.trim());
    const isGreeting = /^(hi|hey|hello|start|help)$/i.test(text.trim());
    if (isReset) { resetSession(); return; }
    if (!greeted && (isGreeting || text.trim().length < 20)) {
      setGreeted(true); setAwaitingEmail(true);
      addMsg({
        role: 'assistant',
        content: candidateEmails.length > 0
          ? 'Hey! Here are the candidates connected to your organization — pick one to start verifying.'
          : "Hey! Share the candidate's email to get started.",
      });
      return;
    }
    if (!activeEmail) {
      const emailInText = extractEmail(text);
      if (emailInText) { await handleEmailSelect(emailInText); }
      else {
        setAwaitingEmail(true);
        addMsg({
          role: 'assistant',
          content: candidateEmails.length > 0
            ? 'Please pick a candidate from the list first.'
            : "Please share the candidate's email first.",
        });
      }
      return;
    }
    addMsg({ role: 'assistant', content: 'Checking…' });
    await runAgent(activeEmail, text);
  }

  async function sendMessage(text: string) {
    if (!text.trim() || loading) return;
    addMsg({ role: 'user', content: text });
    setInput('');
    setLoading(true);
    try { await processMessage(text); }
    finally { setLoading(false); }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setMessages((prev) => [...prev, {
      id: `file-${Date.now()}`, role: 'user', content: '', isFile: true, fileName: file.name,
    }]);
    setLoading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch(`${API_BASE_URL}/extract/upload-file`, { method: 'POST', body: form });
      if (!res.ok) throw new Error(`Upload failed: HTTP ${res.status}`);
      const { text } = await res.json();
      if (!text?.trim()) {
        addMsg({ role: 'assistant', content: `⚠️ Couldn't extract text from **${file.name}**.` });
        return;
      }
      const parsed = parseRequirementsFromText(text);
      if (!parsed.length) {
        addMsg({ role: 'assistant', content: `⚠️ No requirements parsed from **${file.name}**. Try typing them manually.` });
        return;
      }
      if (!activeEmail) {
        addMsg({
          role: 'assistant',
          content: `Got **${parsed.length}** requirement(s) from **${file.name}**. Select a candidate first, then I'll run the verification.`,
        });
        setAwaitingEmail(true);
        return;
      }
      setMessages((prev) => [...prev, {
        id: `review-${Date.now()}`, role: 'assistant', content: '',
        pendingRequirements: parsed, pendingFileName: file.name,
      }]);
    } catch (err: any) {
      addMsg({ role: 'assistant', content: `⚠️ Upload error: ${err?.message}` });
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  }

  const showPicker = greeted && awaitingEmail && candidateEmails.length > 0 && !activeEmail;

  return (
    <div className="flex gap-4 h-[calc(100vh-6rem)] max-w-7xl mx-auto py-2">

      {/* ── Left: Chat ───────────────────────────────────────────────────────── */}
      <div className="flex flex-col flex-1 min-w-0 space-y-3">
        <div>
          <h1 className="text-2xl font-semibold">Verification Agent</h1>
          <p className="text-sm text-muted-foreground">
            Pick a candidate, then ask anything — documents are checked instantly.
          </p>
        </div>

        {activeEmail && <SessionBar email={activeEmail} onReset={resetSession} />}

        <Card className="flex flex-col flex-1 min-h-0">
          <CardContent className="flex flex-col flex-1 min-h-0 p-0">
            {/* Messages */}
            <div className="flex-1 overflow-y-auto flex flex-col gap-3 p-4">
              {messages.map((msg) => (
                <div key={msg.id} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                  <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    msg.role === 'user'
                      ? 'bg-primary text-primary-foreground'
                      : 'border border-border bg-muted text-muted-foreground'
                  }`}>
                    {msg.role === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                  </div>

                  {msg.isFile ? (
                    <div className="flex items-center gap-3 rounded-2xl rounded-tr-sm bg-primary/20 border border-primary/30 px-4 py-3 text-sm max-w-[80%]">
                      <FileText className="h-5 w-5 shrink-0 text-primary" />
                      <div>
                        <p className="font-semibold text-sm">{msg.fileName}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">File uploaded</p>
                      </div>
                    </div>
                  ) : msg.pendingRequirements ? (
                    <RequirementsReviewBubble
                      fileName={msg.pendingFileName ?? 'document'}
                      initialRequirements={msg.pendingRequirements}
                      onConfirm={(reqs) => {
                        setMessages((prev) => prev.map((m) =>
                          m.id === msg.id ? { ...m, pendingRequirements: undefined } : m,
                        ));
                        handleRequirementsConfirmed(reqs);
                      }}
                      onDiscard={() => handleRequirementsDiscarded(msg.id)}
                    />
                  ) : msg.role === 'agent' && msg.report ? (
                    <ReportBubble report={msg.report} onEscalated={handleEscalated} />
                  ) : (
                    <div className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'rounded-tr-sm bg-primary text-primary-foreground'
                        : 'rounded-tl-sm border border-border bg-muted/40 text-foreground'
                    }`}>
                      {msg.content}
                    </div>
                  )}
                </div>
              ))}

              {showPicker && (
                <div className="flex gap-3 flex-row">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground">
                    <Bot className="h-4 w-4" />
                  </div>
                  <EmailPicker emails={candidateEmails} onSelect={handleEmailSelect} />
                </div>
              )}

              {loading && (
                <div className="flex gap-3 flex-row">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div className="rounded-2xl rounded-tl-sm border border-border bg-muted/40 px-4 py-3">
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {/* Input */}
            <div className="border-t bg-muted/20 p-4 shrink-0">
              <div className="flex flex-col overflow-hidden rounded-2xl border border-input bg-background shadow-sm focus-within:ring-1 focus-within:ring-primary">
                <Textarea
                  placeholder={activeEmail ? `Ask anything about ${activeEmail}…` : 'Pick a candidate first…'}
                  className="min-h-[64px] w-full resize-none border-0 bg-transparent p-4 text-sm focus-visible:ring-0 focus-visible:ring-offset-0 shadow-none"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(input); } }}
                  disabled={loading}
                />
                <div className="flex items-center justify-between bg-transparent p-2 pt-0">
                  <Button size="sm" variant="ghost"
                    className="h-8 gap-2 rounded-xl text-muted-foreground hover:text-foreground"
                    onClick={() => fileRef.current?.click()} disabled={loading} type="button">
                    <Upload className="h-4 w-4" /><span>Upload Requirements</span>
                  </Button>
                  <input ref={fileRef} type="file" accept=".pdf,.docx" className="hidden" onChange={handleFileUpload} />
                  <Button size="sm" className="h-8 gap-1.5 rounded-xl px-3"
                    onClick={() => sendMessage(input)} disabled={loading || !input.trim()} type="button">
                    <span>Send</span><Send className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              <p className="mt-2 text-xs text-muted-foreground px-1">
                {activeEmail
                  ? 'Type requirements · upload PDF/DOCX · say "reset" to switch'
                  : 'Shift + Enter for new line'}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── Right: Escalation Feed ───────────────────────────────────────────── */}
      <div className="w-80 shrink-0 flex flex-col">
        <div className="mb-3 h-[60px]" />{/* aligns with left panel header */}
        <Card className="flex flex-col flex-1 min-h-0">
          <CardContent className="flex flex-col flex-1 min-h-0 p-0">
            <EscalationFeed items={escalations} onItemResolved={handleItemResolved} />
          </CardContent>
        </Card>
      </div>

    </div>
  );
}