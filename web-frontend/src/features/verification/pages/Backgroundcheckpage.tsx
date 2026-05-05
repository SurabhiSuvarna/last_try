import { useState, useRef, useEffect, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Activity, Github, Linkedin, Search, Database, RefreshCw, FileText, ChevronDown, ChevronUp, Network, ClipboardList } from 'lucide-react';
import { API_BASE_URL } from '@/lib/apiConfig';
import { getAuthTokenFromStorage } from '@/services/sessionStorage';

const TEMPORAL_BASES = [
  import.meta.env.VITE_TEMPORAL_API_URL ?? 'http://localhost:3001',
  'http://127.0.0.1:3001',
];

function authHeaders(): Record<string, string> {
  const token = getAuthTokenFromStorage() ?? '';
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function requestJson(path: string, init: RequestInit, bases = [API_BASE_URL]): Promise<any> {
  let lastError: Error | null = null;
  for (const base of bases) {
    try {
      const res = await fetch(`${base}${path}`, init);
      const text = await res.text();
      let data: any;
      try { data = JSON.parse(text); } catch { data = { raw: text }; }
      if (!res.ok) {
        const err: any = new Error(data?.detail || data?.error || `HTTP ${res.status}`);
        err.status = res.status;
        if (res.status === 404) { lastError = err; continue; }
        throw err;
      }
      return data;
    } catch (err: any) {
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }
  throw lastError || new Error('Unable to reach API');
}

async function callApi(path: string) { return requestJson(`/osint${path}`, { method: 'GET', headers: authHeaders() }, [API_BASE_URL]); }
async function callApiForm(path: string, fd: FormData) { return requestJson(`/osint${path}`, { method: 'POST', body: fd, headers: authHeaders() }, [API_BASE_URL]); }
async function callTemporal(path: string) { return requestJson(path, { method: 'GET' }, TEMPORAL_BASES); }

interface SourceStat { source: string; claims: number; platforms: string[]; success: boolean; error: string | null; elapsed_seconds: number; }
interface GoldenRecord { entity_id: string; confidence_score: number; resolution_method: string; alias_count: number; source_count: number; platforms: string[]; quarantined: boolean; }
interface PersonaReport { entity_id: string; report_type: string; overall_confidence?: number; trust_score?: number; verdict: string; generated_at: string; [key: string]: any; }
interface ResolveData { total_claims?: number; total_clusters?: number; golden_records_count?: number; kafka?: { published: number }; sources?: SourceStat[]; source_details?: any; golden_records?: GoldenRecord[]; golden_records_full?: any; raw_claims_pre_hmac?: any; intake?: any; source_plan?: any; }

const DEMO_DATA: ResolveData = {
  total_claims: 31, total_clusters: 9, golden_records_count: 9, kafka: { published: 9 },
  sources: [
    { source: 'maigret', claims: 29, platforms: ['github', 'x', 'instagram'], success: true, error: null, elapsed_seconds: 58.2 },
    { source: 'academic', claims: 2, platforms: ['openalex', 'semantic_scholar'], success: true, error: null, elapsed_seconds: 2.3 },
    { source: 'github_octosuite', claims: 1, platforms: ['github'], success: true, error: null, elapsed_seconds: 0.6 },
    { source: 'h8mail', claims: 1, platforms: ['linkedin'], success: true, error: null, elapsed_seconds: 0.7 },
  ],
  source_details: {
    github_octosuite: {
      profile: { display_name: 'Elon Musk', location: 'Texas, USA', bio: 'Technoking of Tesla, Imperator of Mars', company: '@x', blog: 'https://x.com/elonmusk', public_repos: 12, followers: 120000, following: 1, account_created_at: '2010-06-04', account_updated_at: '2026-04-14' },
      repos: [{ name: 'open-source-rocket', language: 'Python', stars: 1200, forks: 88, updated_at: '2026-04-10' }, { name: 'neural-prototypes', language: 'C++', stars: 940, forks: 61, updated_at: '2026-03-18' }],
      pull_request_events: [{ target_repo: 'owner/project-a', pr_state: 'merged', pr_title: 'Improve launch telemetry', created_at: '2026-02-11' }],
      orgs: [{ login: 'x', display_name: 'X Corp' }, { login: 'spacex', display_name: 'SpaceX' }],
      language_distribution: { Python: 52, 'C++': 31, Rust: 17 },
      technical_profile: { primary_language: 'Python', active_repo_count: 7, org_count: 2, merged_pr_count: 5, external_pr_count: 2 },
    },
    linkedin: {
      signal_groups: {
        tier_1_identity_anchors: { canonical_url: 'https://linkedin.com/in/elonmusk', vanity_name: 'elonmusk', full_name: 'Elon Musk', headline: 'Technoking of Tesla at X', location: 'Austin, Texas', email: null },
        tier_2_profile_enrichment: { summary: 'Builder, founder, and systems thinker.', connections_count: 500, follower_count: 180000, is_open_to_work: false, languages: ['English', 'Afrikaans'] },
        tier_3_employment_history: [{ company_name: 'xAI', title: 'Founder', start_date: '2023', end_date: null, location: 'Austin, Texas' }],
        tier_4_education: [{ school_name: 'University of Pennsylvania', degree: 'BS', field_of_study: 'Physics / Economics', start_date: '1989', end_date: '1995' }],
        tier_5_confidence_signals: { profile_completeness: 10, has_profile_photo: true, connection_degree: '1st', is_verified: true, activity_recency: '2026-04-14' },
      },
    },
  },
  golden_records: [
    { entity_id: 'a1b2c3d4', confidence_score: 0.93, resolution_method: 'probabilistic', alias_count: 6, source_count: 2, platforms: ['github', 'linkedin'], quarantined: false },
    { entity_id: 'e5f6g7h8', confidence_score: 0.61, resolution_method: 'probabilistic', alias_count: 2, source_count: 1, platforms: ['x'], quarantined: false },
    { entity_id: 'i9j0k1l2', confidence_score: 0.34, resolution_method: 'probabilistic', alias_count: 1, source_count: 1, platforms: ['instagram'], quarantined: true },
  ],
  intake: { mode: 'resume', resume_uploaded: true, resolved_inputs: { name: 'Elon Musk', username: 'elonmusk', email: '-', linkedin_url: 'https://linkedin.com/in/elonmusk' }, extracted: { emails: ['contact@example.com'], phones: ['+14155552671'], usernames: ['elonmusk'] } },
  source_plan: { selected_sources: ['academic', 'github', 'linkedin', 'holehe', 'h8mail'] },
};

// ─── UI primitives ────────────────────────────────────────────────────────────

function StatusBadge({ text, mode }: { text: string; mode: '' | 'ok' | 'warn' }) {
  const cls = { '': 'bg-muted/60 text-muted-foreground border-border', ok: 'bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20', warn: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20' }[mode];
  return <div className={`rounded-lg border px-3 py-2 text-xs font-mono ${cls}`}>{text}</div>;
}

function SectionPanel({ title, children, defaultOpen = true }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-border rounded-xl overflow-hidden">
      <button onClick={() => setOpen(!open)} className="w-full flex items-center justify-between px-4 py-3 bg-muted/40 hover:bg-muted/60 transition-colors text-left">
        <span className="text-sm font-semibold">{title}</span>
        {open ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
      </button>
      {open && <div className="p-4 space-y-3">{children}</div>}
    </div>
  );
}

function KpiGrid({ claims, clusters, golden, kafka }: { claims: number; clusters: number; golden: number; kafka: number }) {
  return (
    <div className="grid grid-cols-4 gap-3">
      {[['Total Claims', claims], ['Clusters', clusters], ['Golden Records', golden], ['Kafka Published', kafka]].map(([l, v]) => (
        <div key={String(l)} className="rounded-xl border border-border bg-muted/30 p-3 text-center">
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{String(l)}</p>
          <p className="text-2xl font-bold mt-1 font-mono">{String(v)}</p>
        </div>
      ))}
    </div>
  );
}

function DataTable({ headers, rows, emptyMsg }: { headers: string[]; rows: any[][]; emptyMsg: string }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-xs">
        <thead><tr className="border-b border-border bg-muted/40">{headers.map(h => <th key={h} className="text-left px-3 py-2 text-[10px] uppercase tracking-wide text-muted-foreground font-semibold whitespace-nowrap">{h}</th>)}</tr></thead>
        <tbody>
          {rows.length === 0
            ? <tr><td colSpan={headers.length} className="px-3 py-4 text-center text-muted-foreground italic">{emptyMsg}</td></tr>
            : rows.map((row, i) => <tr key={i} className="border-b border-border/50 last:border-0 hover:bg-muted/20 transition-colors">{row.map((cell, j) => <td key={j} className="px-3 py-2 font-mono">{cell}</td>)}</tr>)
          }
        </tbody>
      </table>
    </div>
  );
}

function JsonViewer({ data, label }: { data: any; label: string }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{label}</p>
      <pre className="rounded-lg bg-zinc-950 dark:bg-black text-zinc-200 text-[11px] font-mono p-3 max-h-64 overflow-auto border border-zinc-800 leading-relaxed">{JSON.stringify(data ?? {}, null, 2)}</pre>
    </div>
  );
}

function FieldInput({ label, id, value, onChange, placeholder, type = 'text', disabled = false }: { label: string; id: string; value: string; onChange: (v: string) => void; placeholder: string; type?: string; disabled?: boolean }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-xs font-medium text-muted-foreground">{label}</label>
      <input id={id} type={type} value={value} placeholder={placeholder} disabled={disabled} onChange={e => onChange(e.target.value)} className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600 disabled:opacity-50" />
    </div>
  );
}

function SelectInput({ label, id, value, onChange, options }: { label: string; id: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-xs font-medium text-muted-foreground">{label}</label>
      <select id={id} value={value} onChange={e => onChange(e.target.value)} className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30">
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

function Btn({ children, onClick, variant = 'primary', disabled = false, className = '' }: { children: React.ReactNode; onClick?: () => void; variant?: 'primary' | 'secondary'; disabled?: boolean; className?: string }) {
  const base = 'inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition-all disabled:opacity-50 disabled:cursor-wait';
  const v = variant === 'primary' ? 'bg-teal-700 hover:bg-teal-600 active:scale-[0.98] text-white' : 'bg-muted hover:bg-muted/80 active:scale-[0.98] text-foreground border border-border';
  return <button onClick={onClick} disabled={disabled} className={`${base} ${v} ${className}`}>{children}</button>;
}

// ─── NavPill: reusable navigation pill button ─────────────────────────────────

function NavPill({ icon, label, onClick, color = 'blue' }: { icon: React.ReactNode; label: string; onClick: () => void; color?: 'blue' | 'purple' }) {
  const cls = color === 'purple'
    ? 'bg-purple-500/10 hover:bg-purple-500/20 border-purple-500/20 text-purple-700 dark:text-purple-400'
    : 'bg-blue-500/10 hover:bg-blue-500/20 border-blue-500/20 text-blue-700 dark:text-blue-400';
  return (
    <button onClick={onClick} className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${cls}`}>
      {icon}{label}
    </button>
  );
}

// ─── GitHub Details ───────────────────────────────────────────────────────────

function GitHubDetails({ data }: { data: any }) {
  if (!data) return <p className="text-xs text-muted-foreground italic">Run a resolution to view GitHub Octosuite details.</p>;
  const profile = data.profile ?? {}, repos = data.repos ?? [], prs = data.pull_request_events ?? [], orgs = data.orgs ?? [], langDist = data.language_distribution ?? {}, tech = data.technical_profile ?? {};
  return (
    <div className="space-y-4">
      <div>
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-2">Account Snapshot</p>
        <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs">
          {[['Display Name', profile.display_name], ['Location', profile.location], ['Company', profile.company], ['Blog', profile.blog], ['Public Repos', profile.public_repos], ['Followers / Following', `${profile.followers ?? 0} / ${profile.following ?? 0}`], ['Created', profile.account_created_at], ['Updated', profile.account_updated_at]].map(([k, v]) => (
            <div key={String(k)}><span className="text-muted-foreground">{k}: </span><span className="font-mono">{String(v ?? '-')}</span></div>
          ))}
        </div>
        {profile.bio && <p className="text-xs text-muted-foreground mt-1">{profile.bio}</p>}
      </div>
      <div>
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-2">Language Distribution</p>
        <div className="flex flex-wrap gap-1.5">{Object.entries(langDist).map(([lang, pct]) => <span key={lang} className="rounded-full bg-teal-500/10 border border-teal-500/20 text-teal-700 dark:text-teal-400 px-2 py-0.5 text-[11px] font-semibold">{lang} {String(pct)}%</span>)}</div>
      </div>
      <div>
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-2">Technical Profile</p>
        <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs">
          {[['Primary Language', tech.primary_language], ['Active Repos (12m)', tech.active_repo_count], ['Org Count', tech.org_count], ['Merged PRs', tech.merged_pr_count], ['External PRs', tech.external_pr_count]].map(([k, v]) => (
            <div key={String(k)}><span className="text-muted-foreground">{k}: </span><span className="font-mono">{String(v ?? '-')}</span></div>
          ))}
        </div>
      </div>
      <div>
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-2">Organizations</p>
        <div className="flex flex-wrap gap-1.5">{orgs.length ? orgs.map((o: any) => <span key={o.login} className="rounded-full bg-muted border border-border text-foreground px-2 py-0.5 text-[11px] font-semibold">{o.login}{o.display_name ? ` (${o.display_name})` : ''}</span>) : <span className="text-xs text-muted-foreground italic">No organizations reported.</span>}</div>
      </div>
      <DataTable headers={['Name', 'Language', 'Stars', 'Forks', 'Updated']} rows={repos.slice(0, 10).map((r: any) => [r.name, r.language ?? '-', r.stars ?? 0, r.forks ?? 0, r.updated_at ?? '-'])} emptyMsg="No repositories returned." />
      <DataTable headers={['Target Repo', 'State', 'Title', 'Created']} rows={prs.slice(0, 8).map((p: any) => [p.target_repo, p.pr_state, p.pr_title, p.created_at])} emptyMsg="No pull request events." />
    </div>
  );
}

// ─── LinkedIn Details ─────────────────────────────────────────────────────────

function LinkedInDetails({ data }: { data: any }) {
  if (!data) return <p className="text-xs text-muted-foreground italic">Run a resolution or LinkedIn lookup to view details.</p>;
  const sg = data.signal_groups ?? {}, anchors = sg.tier_1_identity_anchors ?? data, enrichment = sg.tier_2_profile_enrichment ?? data, employment: any[] = sg.tier_3_employment_history ?? data.experiences ?? [], education: any[] = sg.tier_4_education ?? data.educations ?? [], confidence = sg.tier_5_confidence_signals ?? data;
  return (
    <div className="space-y-4">
      <div>
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-2">Tier 1 — Identity Anchors</p>
        <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs">{[['Full Name', anchors.full_name], ['Vanity Name', anchors.vanity_name], ['Headline', anchors.headline], ['Location', anchors.location], ['Email', anchors.email], ['URL', anchors.canonical_url]].map(([k, v]) => <div key={String(k)}><span className="text-muted-foreground">{k}: </span><span className="font-mono break-all">{String(v ?? '-')}</span></div>)}</div>
      </div>
      <div>
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-2">Tier 2 — Profile Enrichment</p>
        <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs">{[['Connections', enrichment.connections_count], ['Followers', enrichment.follower_count], ['Open to Work', enrichment.is_open_to_work ? 'yes' : 'no'], ['Summary', enrichment.summary]].map(([k, v]) => <div key={String(k)}><span className="text-muted-foreground">{k}: </span><span className="font-mono">{String(v ?? '-')}</span></div>)}</div>
        <div className="flex flex-wrap gap-1.5 mt-2">{(enrichment.languages ?? []).map((l: string) => <span key={l} className="rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-700 dark:text-blue-400 px-2 py-0.5 text-[11px] font-semibold">{l}</span>)}</div>
      </div>
      <div>
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-2">Tier 3 — Employment History</p>
        <DataTable headers={['Company', 'Title', 'Start', 'End', 'Location']} rows={employment.slice(0, 8).map(e => [e.company_name ?? e.company ?? '-', e.title ?? e.position_title ?? '-', e.start_date ?? e.from_date ?? '-', e.end_date ?? e.to_date ?? 'Present', e.location ?? '-'])} emptyMsg="No employment history." />
      </div>
      <div>
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-2">Tier 4 — Education</p>
        <DataTable headers={['School', 'Degree', 'Field', 'Start', 'End']} rows={education.slice(0, 8).map(e => [e.school_name ?? e.institution ?? '-', e.degree ?? '-', e.field_of_study ?? '-', e.start_date ?? e.from_date ?? '-', e.end_date ?? e.to_date ?? '-'])} emptyMsg="No education records." />
      </div>
      <div>
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-2">Tier 5 — Confidence Signals</p>
        <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs">{[['Completeness', confidence.profile_completeness], ['Has Photo', confidence.has_profile_photo ? 'yes' : 'no'], ['Connection Degree', confidence.connection_degree], ['Verified', String(confidence.is_verified)], ['Activity Recency', confidence.activity_recency]].map(([k, v]) => <div key={String(k)}><span className="text-muted-foreground">{k}: </span><span className="font-mono">{String(v ?? '-')}</span></div>)}</div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function BackgroundCheckPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const state = (location.state ?? {}) as { candidateEmail?: string; escalationId?: string };

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState(state.candidateEmail ?? '');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [institution, setInstitution] = useState('');
  const [resumeFile, setResumeFile] = useState<File | null>(null);

  const [resolveStatus, setResolveStatus] = useState<{ text: string; mode: '' | 'ok' | 'warn' }>({ text: 'Ready.', mode: '' });
  const [resolveData, setResolveData] = useState<ResolveData | null>(null);
  const [resolveRunning, setResolveRunning] = useState(false);

  const [healthStatus, setHealthStatus] = useState<{ text: string; mode: '' | 'ok' | 'warn' }>({ text: 'Checking…', mode: '' });

  const [rawUsername, setRawUsername] = useState('');
  const [rawConfidence, setRawConfidence] = useState('0.3');
  const [rawVerify, setRawVerify] = useState('false');
  const [rawStatus, setRawStatus] = useState<{ text: string; mode: '' | 'ok' | 'warn' }>({ text: 'Waiting.', mode: '' });
  const [rawRunning, setRawRunning] = useState(false);
  const [rawJson, setRawJson] = useState<any>(null);

  const [ghUsername, setGhUsername] = useState('');
  const [ghConfidence, setGhConfidence] = useState('0.35');
  const [ghStatus, setGhStatus] = useState<{ text: string; mode: '' | 'ok' | 'warn' }>({ text: 'Waiting.', mode: '' });
  const [ghRunning, setGhRunning] = useState(false);

  const [liUrl, setLiUrl] = useState('');
  const [liStatus, setLiStatus] = useState<{ text: string; mode: '' | 'ok' | 'warn' }>({ text: 'Waiting.', mode: '' });
  const [liRunning, setLiRunning] = useState(false);

  const [acadName, setAcadName] = useState('');
  const [acadInstitution, setAcadInstitution] = useState('');
  const [acadConfidence, setAcadConfidence] = useState('0.3');
  const [acadStatus, setAcadStatus] = useState<{ text: string; mode: '' | 'ok' | 'warn' }>({ text: 'Waiting.', mode: '' });
  const [acadRunning, setAcadRunning] = useState(false);

  const [temporalStatus, setTemporalStatus] = useState<{ text: string; mode: '' | 'ok' | 'warn' }>({ text: 'Waiting for Temporal data.', mode: '' });
  const [temporalRunning, setTemporalRunning] = useState(false);
  const [graphNodes, setGraphNodes] = useState(0);
  const [graphEdges, setGraphEdges] = useState(0);
  const [currentOrgs, setCurrentOrgs] = useState(0);
  const [personaSummary, setPersonaSummary] = useState('No data yet.');
  const [personaTotal, setPersonaTotal] = useState(0);
  const [personaOrgs, setPersonaOrgs] = useState(0);
  const [reportsCount, setReportsCount] = useState(0);
  const [reports, setReports] = useState<PersonaReport[]>([]);
  const [selectedReport, setSelectedReport] = useState<any>(null);
  const [graphJson, setGraphJson] = useState<any>(null);

  // ── Persist resolveData across navigation ────────────────────────────────────

  // Load persisted data on mount
  useEffect(() => {
    const saved = sessionStorage.getItem('resolveData');
    if (saved) {
      try { setResolveData(JSON.parse(saved)); } catch {}
    }
  }, []);

  // Save data whenever it changes
  useEffect(() => {
    if (resolveData) {
      sessionStorage.setItem('resolveData', JSON.stringify(resolveData));
    }
  }, [resolveData]);

  // ─────────────────────────────────────────────────────────────────────────────

  function getOctoDetails(d: ResolveData | null) { if (!d) return null; const direct = d.source_details?.github_octosuite; if (direct) return Array.isArray(direct) ? direct[0] : direct; return d.sources?.find(s => s.source === 'github_octosuite') ?? null; }
  function getLinkedInDetails(d: ResolveData | null) { if (!d) return null; const direct = d.source_details?.linkedin; if (direct) return Array.isArray(direct) ? direct[0] : direct; return d.sources?.find(s => s.source === 'linkedin') ?? null; }
  function qs(obj: Record<string, any>) { const p = new URLSearchParams(); for (const [k, v] of Object.entries(obj)) { if (v !== undefined && v !== null && String(v).trim() !== '') p.set(k, String(v)); } return p.toString(); }

  const checkHealth = useCallback(async () => {
    try { const [h, r] = await Promise.all([callApi('/health'), callApi('/ready')]); setHealthStatus({ text: `Health: ${h.status} | Kafka: ${r.kafka}`, mode: 'ok' }); }
    catch (err: any) { setHealthStatus({ text: `Health check failed: ${err.message}`, mode: 'warn' }); }
  }, []);

  const refreshTemporal = useCallback(async () => {
    setTemporalRunning(true); setTemporalStatus({ text: 'Refreshing…', mode: '' });
    try {
      const [graph, current, persona, reps] = await Promise.all([callTemporal('/graph?mode=evolution'), callTemporal('/current'), callTemporal('/persona'), callTemporal('/reports')]);
      setGraphNodes(Array.isArray(graph.nodes) ? graph.nodes.length : 0);
      setGraphEdges(Array.isArray(graph.edges) ? graph.edges.length : 0);
      setCurrentOrgs(Array.isArray(current) ? current.length : 0);
      setPersonaSummary(persona.summary || 'No persona summary available.');
      setPersonaTotal(persona.total_people ?? 0);
      setPersonaOrgs(Array.isArray(persona.orgs) ? persona.orgs.length : 0);
      setReportsCount(Array.isArray(reps) ? reps.length : 0);
      setReports(Array.isArray(reps) ? reps : []);
      setGraphJson(graph);
      setTemporalStatus({ text: 'Temporal graph and persona data refreshed.', mode: 'ok' });
    } catch (err: any) { setTemporalStatus({ text: `Refresh failed: ${err.message}`, mode: 'warn' }); }
    finally { setTemporalRunning(false); }
  }, []);

  useEffect(() => { checkHealth(); refreshTemporal(); }, [checkHealth, refreshTemporal]);

  async function runPipeline(preview = false) {
    if (preview) { setResolveData(DEMO_DATA); setResolveStatus({ text: 'Loaded demo snapshot.', mode: 'ok' }); return; }
    if (!name && !username && !email && !linkedinUrl && !resumeFile) { setResolveStatus({ text: 'Provide a resume or at least name, username, email, or LinkedIn URL.', mode: 'warn' }); return; }
    setResolveRunning(true); setResolveStatus({ text: resumeFile ? `Running with resume: ${resumeFile.name}` : 'Running full identity resolution…', mode: '' });
    try {
      const fd = new FormData();
      if (resumeFile) fd.append('resume', resumeFile);
      if (name) fd.append('name', name); if (username) fd.append('username', username); if (email) fd.append('email', email); if (linkedinUrl) fd.append('linkedin_url', linkedinUrl); if (institution) fd.append('institution', institution);
      let data: ResolveData;
      try { data = await callApiForm('/resolve-identity-intake', fd); }
      catch (err: any) { if (String(err?.message).toLowerCase().includes('not found') && !resumeFile) { data = await callApi(`/resolve-identity?${qs({ name, username, email, linkedin_url: linkedinUrl, institution })}`); } else throw err; }
      setResolveData(data); setResolveStatus({ text: `Full pipeline completed (${data.intake?.mode || 'direct'}).`, mode: 'ok' });
      refreshTemporal().catch(() => {});
    } catch (err: any) { setResolveStatus({ text: `Failed: ${err.message}`, mode: 'warn' }); }
    finally { setResolveRunning(false); }
  }

  async function runRaw() { if (!rawUsername) return; setRawRunning(true); setRawStatus({ text: 'Publishing raw Maigret event…', mode: '' }); try { const data = await callApi(`/search-username-filtered?${qs({ username: rawUsername, min_confidence: rawConfidence, verify_http: rawVerify, emit_kafka: true })}`); setRawJson(data); setRawStatus({ text: 'Raw event published to Kafka.', mode: 'ok' }); refreshTemporal().catch(() => {}); } catch (err: any) { setRawStatus({ text: `Failed: ${err.message}`, mode: 'warn' }); } finally { setRawRunning(false); } }
  async function runGitHub() { if (!ghUsername) return; setGhRunning(true); setGhStatus({ text: 'Running GitHub lookup…', mode: '' }); try { const data = await callApi(`/search-github?${qs({ username: ghUsername, min_confidence: ghConfidence })}`); setResolveData(prev => ({ ...prev, source_details: { ...prev?.source_details, github_octosuite: data.source_details?.github_octosuite ?? data } })); setGhStatus({ text: `GitHub complete. Claims: ${data.total_claims ?? 0}`, mode: 'ok' }); } catch (err: any) { setGhStatus({ text: `GitHub failed: ${err.message}`, mode: 'warn' }); } finally { setGhRunning(false); } }
  async function runLinkedIn() { if (!liUrl) return; setLiRunning(true); setLiStatus({ text: 'Running LinkedIn lookup…', mode: '' }); try { const data = await callApi(`/resolve-identity?${qs({ linkedin_url: liUrl })}`); setResolveData(data); setLiStatus({ text: `LinkedIn complete. Claims: ${data.total_claims ?? 0}`, mode: 'ok' }); } catch (err: any) { setLiStatus({ text: `LinkedIn failed: ${err.message}`, mode: 'warn' }); } finally { setLiRunning(false); } }
  async function runAcademic() { if (!acadName) return; setAcadRunning(true); setAcadStatus({ text: 'Running researcher OSINT…', mode: '' }); try { const data = await callApi(`/search-academic?${qs({ name: acadName, institution: acadInstitution, min_confidence: acadConfidence, emit_kafka: true })}`); setRawJson(data); setAcadStatus({ text: `Academic complete. Authors found: ${data.total_authors_found ?? 0}`, mode: 'ok' }); refreshTemporal().catch(() => {}); } catch (err: any) { setAcadStatus({ text: `Academic failed: ${err.message}`, mode: 'warn' }); } finally { setAcadRunning(false); } }

  return (
    <div className="mx-auto max-w-7xl space-y-4 py-4 px-2">

      <button onClick={() => navigate(-1)} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
        <ArrowLeft className="h-4 w-4" /> Back to Review Requests
      </button>

      {/* ── Hero with integrated nav bar ── */}
      <div className="rounded-2xl bg-gradient-to-br from-teal-900 via-teal-700 to-teal-800 p-5 text-white">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Background Intelligence</h1>
            <p className="text-teal-200 text-sm mt-1 max-w-2xl">A Certisure feature for multi-source identity resolution, source-specific runs, and live pipeline diagnostics.</p>
          </div>
          <span className="rounded-full border border-white/30 bg-white/10 px-3 py-1.5 text-xs font-semibold text-teal-100 whitespace-nowrap">
            Maigret + Academic + GitHub + LinkedIn + Holehe + H8mail
          </span>
        </div>
        {/* Navigation strip */}
        <div className="mt-4 pt-4 border-t border-white/20 flex items-center gap-2 flex-wrap">
          <span className="text-xs text-teal-300 font-medium">Navigate to:</span>
          <button
            onClick={() => navigate('/background-check/graph')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
          >
            <Network className="h-3.5 w-3.5" /> EvoKG Graph
          </button>
          <button
            onClick={() => navigate('/background-check/reports')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
          >
            <ClipboardList className="h-3.5 w-3.5" /> Persona Reports
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1.15fr_0.85fr] gap-4">

        {/* LEFT */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
            <div>
              <h2 className="text-lg font-bold">Full Identity Resolution</h2>
              <p className="text-sm text-muted-foreground">Merge claims, resolve with Splink, and publish to identity.resolved.</p>
              <p className="text-xs text-muted-foreground mt-2 bg-amber-500/5 border border-amber-500/20 rounded-lg px-3 py-2">This panel runs the real pipeline against live OSINT sources and publishes actual golden records to Kafka. Do not rely on the demo preview button for production data.</p>
            </div>

            <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <FieldInput label="Name" id="r-name" value={name} onChange={setName} placeholder="Elon Musk" />
                <FieldInput label="Username (optional)" id="r-user" value={username} onChange={setUsername} placeholder="elonmusk" />
                <FieldInput label="Email (optional)" id="r-email" value={email} onChange={setEmail} placeholder="target@example.com" type="email" />
                <FieldInput label="LinkedIn URL (optional)" id="r-li" value={linkedinUrl} onChange={setLinkedinUrl} placeholder="https://linkedin.com/in/…" />
                <FieldInput label="Institution (optional)" id="r-inst" value={institution} onChange={setInstitution} placeholder="SpaceX" />
              </div>
              <div className="rounded-xl border border-dashed border-border bg-background p-3 space-y-2">
                <div className="cursor-pointer hover:bg-muted/30 rounded-lg p-2 transition-colors" onClick={() => fileRef.current?.click()}>
                  <p className="text-sm font-semibold">Primary Input: Resume Upload</p>
                  <p className="text-xs text-muted-foreground">Choose PDF or DOCX. If omitted, falls back to name-based discovery.</p>
                </div>
                <input ref={fileRef} type="file" accept=".pdf,.docx" className="hidden" onChange={e => setResumeFile(e.target.files?.[0] ?? null)} />
                <p className="text-xs text-muted-foreground px-2">{resumeFile ? `Selected: ${resumeFile.name} (${(resumeFile.size / 1024).toFixed(1)} KB)` : 'No resume selected.'}</p>
                <Btn variant="secondary" onClick={() => { setResumeFile(null); if (fileRef.current) fileRef.current.value = ''; }}>Clear Resume</Btn>
              </div>
              <div className="flex gap-2 flex-wrap">
                <Btn onClick={() => runPipeline(false)} disabled={resolveRunning}><Activity className="h-3.5 w-3.5" />{resolveRunning ? 'Running…' : 'Run Full Pipeline'}</Btn>
                <Btn variant="secondary" onClick={() => runPipeline(true)} disabled={resolveRunning}>Preview Sample Output</Btn>
              </div>
              <StatusBadge {...resolveStatus} />
              {resolveData?.intake ? (
                <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs font-mono text-muted-foreground whitespace-pre-wrap leading-relaxed">
                  {[`Mode: ${resolveData.intake.mode || 'direct'}`, `Resume uploaded: ${resolveData.intake.resume_uploaded ? 'yes' : 'no'}`, `Resolved name: ${resolveData.intake.resolved_inputs?.name || '-'}`, `Resolved username: ${resolveData.intake.resolved_inputs?.username || '-'}`, `Resolved email: ${resolveData.intake.resolved_inputs?.email || '-'}`, ...(resolveData.source_plan?.selected_sources ? [`Source plan: ${resolveData.source_plan.selected_sources.join(' → ')}`] : [])].join('\n')}
                </div>
              ) : <p className="text-xs text-muted-foreground italic">No intake metadata yet.</p>}
            </div>

            <KpiGrid claims={resolveData?.total_claims ?? 0} clusters={resolveData?.total_clusters ?? 0} golden={resolveData?.golden_records_count ?? 0} kafka={resolveData?.kafka?.published ?? 0} />

            <SectionPanel title="Source Stats">
              <DataTable headers={['Source', 'Claims', 'Platforms', 'Success', 'Error', 'Elapsed']} rows={(resolveData?.sources ?? []).map(s => [s.source, s.claims, (s.platforms ?? []).join(', ') || '-', s.success ? 'yes' : 'no', s.error || '-', `${s.elapsed_seconds}s`])} emptyMsg="No data yet — run the pipeline first." />
            </SectionPanel>

            <SectionPanel title="GitHub Octosuite Details" defaultOpen={false}>
              <GitHubDetails data={getOctoDetails(resolveData)} />
            </SectionPanel>

            <SectionPanel title="LinkedIn Details" defaultOpen={false}>
              <LinkedInDetails data={getLinkedInDetails(resolveData)} />
            </SectionPanel>

            <SectionPanel title="Golden Records">
              <DataTable
                headers={['Entity', 'Confidence', 'Method', 'Aliases', 'Sources', 'Platforms', 'Quarantined']}
                rows={(resolveData?.golden_records ?? []).map(r => [r.entity_id.slice(0, 8), r.confidence_score, r.resolution_method, r.alias_count, r.source_count, (r.platforms ?? []).join(', '), r.quarantined ? <span className="text-amber-600 dark:text-amber-400 font-semibold">yes</span> : <span className="text-green-600 dark:text-green-400">no</span>])}
                emptyMsg="No golden records yet — run the pipeline first."
              />
            </SectionPanel>
          </div>
        </div>

        {/* RIGHT */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
            <div><h2 className="text-lg font-bold">Source-Specific Checks</h2><p className="text-sm text-muted-foreground">Run each source independently for targeted checks.</p></div>

            <SectionPanel title="Platform Health">
              <Btn variant="secondary" onClick={checkHealth}><Activity className="h-3.5 w-3.5" /> Check API + Kafka</Btn>
              <StatusBadge {...healthStatus} />
            </SectionPanel>

            <SectionPanel title="Raw Maigret Producer">
              <div className="grid grid-cols-3 gap-2">
                <FieldInput label="Username" id="raw-u" value={rawUsername} onChange={setRawUsername} placeholder="billgatesclear" />
                <SelectInput label="Min Confidence" id="raw-conf" value={rawConfidence} onChange={setRawConfidence} options={[{ value: '0.3', label: '0.30' }, { value: '0.4', label: '0.40' }, { value: '0.5', label: '0.50' }]} />
                <SelectInput label="Verify HTTP" id="raw-http" value={rawVerify} onChange={setRawVerify} options={[{ value: 'false', label: 'false' }, { value: 'true', label: 'true' }]} />
              </div>
              <Btn onClick={runRaw} disabled={rawRunning || !rawUsername}><Search className="h-3.5 w-3.5" />{rawRunning ? 'Running…' : 'Publish Raw Event'}</Btn>
              <StatusBadge {...rawStatus} />
            </SectionPanel>

            <SectionPanel title="GitHub Account Check">
              <div className="grid grid-cols-3 gap-2">
                <FieldInput label="Username" id="gh-u" value={ghUsername} onChange={setGhUsername} placeholder="torvalds" />
                <SelectInput label="Min Confidence" id="gh-conf" value={ghConfidence} onChange={setGhConfidence} options={[{ value: '0.35', label: '0.35' }, { value: '0.5', label: '0.50' }, { value: '0.7', label: '0.70' }]} />
                <FieldInput label="Mode" id="gh-mode" value="public profile" onChange={() => {}} placeholder="" disabled />
              </div>
              <Btn onClick={runGitHub} disabled={ghRunning || !ghUsername}><Github className="h-3.5 w-3.5" />{ghRunning ? 'Running…' : 'Run GitHub Check'}</Btn>
              <StatusBadge {...ghStatus} />
            </SectionPanel>

            <SectionPanel title="LinkedIn Profile Check">
              <div className="grid grid-cols-3 gap-2">
                <FieldInput label="LinkedIn URL" id="li-url" value={liUrl} onChange={setLiUrl} placeholder="https://linkedin.com/in/username" />
                <FieldInput label="Mode" id="li-mode" value="profile url" onChange={() => {}} placeholder="" disabled />
                <FieldInput label="Output" id="li-out" value="resolve summary" onChange={() => {}} placeholder="" disabled />
              </div>
              <Btn onClick={runLinkedIn} disabled={liRunning || !liUrl}><Linkedin className="h-3.5 w-3.5" />{liRunning ? 'Running…' : 'Run LinkedIn Check'}</Btn>
              <StatusBadge {...liStatus} />
            </SectionPanel>

            <SectionPanel title="Researcher OSINT">
              <div className="grid grid-cols-3 gap-2">
                <FieldInput label="Researcher Name" id="ac-name" value={acadName} onChange={setAcadName} placeholder="Elon Musk" />
                <FieldInput label="Institution (optional)" id="ac-inst" value={acadInstitution} onChange={setAcadInstitution} placeholder="MIT" />
                <SelectInput label="Min Confidence" id="ac-conf" value={acadConfidence} onChange={setAcadConfidence} options={[{ value: '0.3', label: '0.30' }, { value: '0.5', label: '0.50' }, { value: '0.7', label: '0.70' }]} />
              </div>
              <Btn onClick={runAcademic} disabled={acadRunning || !acadName}><Database className="h-3.5 w-3.5" />{acadRunning ? 'Running…' : 'Run Researcher OSINT'}</Btn>
              <StatusBadge {...acadStatus} />
            </SectionPanel>

            <SectionPanel title="Raw JSON Outputs" defaultOpen={false}>
              <JsonViewer data={resolveData?.raw_claims_pre_hmac} label="Pre-HMAC Claims (Raw)" />
              <JsonViewer data={resolveData?.golden_records_full} label="Golden Records JSON (Post-HMAC)" />
              <JsonViewer data={rawJson} label="Last Response JSON" />
            </SectionPanel>
          </div>

          {/* Temporal Graph & Persona */}
          <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <h2 className="text-lg font-bold">Temporal Graph &amp; Persona</h2>
                <p className="text-sm text-muted-foreground">Neo4j graph ingestion and persona reports from live Kafka identity events.</p>
              </div>
              {/* Quick-nav inside card */}
              <div className="flex gap-2 flex-shrink-0">
                <NavPill icon={<Network className="h-3.5 w-3.5" />} label="Open Graph" onClick={() => navigate('/background-check/graph')} color="blue" />
                <NavPill icon={<ClipboardList className="h-3.5 w-3.5" />} label="View Reports" onClick={() => navigate('/background-check/reports')} color="purple" />
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Btn variant="secondary" onClick={refreshTemporal} disabled={temporalRunning}>
                <RefreshCw className={`h-3.5 w-3.5 ${temporalRunning ? 'animate-spin' : ''}`} />
                {temporalRunning ? 'Refreshing…' : 'Refresh Graph + Reports'}
              </Btn>
              <StatusBadge {...temporalStatus} />
            </div>

            <SectionPanel title="Graph Snapshot">
              <div className="grid grid-cols-3 gap-3">
                {[['Nodes', graphNodes], ['Edges', graphEdges], ['Current Orgs', currentOrgs]].map(([k, v]) => (
                  <div key={String(k)} className="rounded-xl border border-border bg-muted/30 p-3 text-center">
                    <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{String(k)}</p>
                    <p className="text-xl font-bold font-mono mt-1">{String(v)}</p>
                  </div>
                ))}
              </div>
              {/* Full-width link button */}
              <button onClick={() => navigate('/background-check/graph')} className="w-full rounded-lg border border-blue-500/20 bg-blue-500/5 hover:bg-blue-500/10 text-blue-700 dark:text-blue-400 py-2 text-xs font-semibold transition-colors flex items-center justify-center gap-1.5">
                <Network className="h-3.5 w-3.5" /> Open Full Graph Visualization →
              </button>
            </SectionPanel>

            <SectionPanel title="Persona Summary">
              <div className="grid grid-cols-3 gap-3 mb-2">
                {[['People', personaTotal], ['Orgs', personaOrgs], ['Reports', reportsCount]].map(([k, v]) => (
                  <div key={String(k)} className="rounded-xl border border-border bg-muted/30 p-3 text-center">
                    <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{String(k)}</p>
                    <p className="text-xl font-bold font-mono mt-1">{String(v)}</p>
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">{personaSummary}</p>
            </SectionPanel>

            <SectionPanel title="Persona Reports" defaultOpen={false}>
              <p className="text-xs text-muted-foreground">Click a row to inspect inline, or open the full reports page.</p>
              <DataTable
                headers={['Entity', 'Report', 'Trust', 'Verdict', 'Generated']}
                rows={reports.slice(0, 12).map(r => [
                  <span className="cursor-pointer text-teal-600 dark:text-teal-400 hover:underline" onClick={() => setSelectedReport(r)}>{r.entity_id}</span>,
                  r.report_type, String(r.overall_confidence ?? r.trust_score ?? 'n/a'), r.verdict, r.generated_at,
                ])}
                emptyMsg="No persona reports captured yet."
              />
              {selectedReport && <JsonViewer data={selectedReport} label="Selected Report JSON" />}
              {/* Full-width link button */}
              <button onClick={() => navigate('/background-check/reports')} className="w-full rounded-lg border border-purple-500/20 bg-purple-500/5 hover:bg-purple-500/10 text-purple-700 dark:text-purple-400 py-2 text-xs font-semibold transition-colors flex items-center justify-center gap-1.5">
                <ClipboardList className="h-3.5 w-3.5" /> Open Full Persona Reports Page →
              </button>
            </SectionPanel>

            <SectionPanel title="Graph JSON Preview" defaultOpen={false}>
              <JsonViewer data={graphJson} label="Graph Snapshot" />
            </SectionPanel>
          </div>
        </div>
      </div>

      {/* View Report CTA */}
      <div className="flex justify-end pb-8">
        <Btn disabled={!resolveData} onClick={() => navigate('/background-check/report', { state: { result: resolveData, candidateEmail: email || state.candidateEmail, escalationId: state.escalationId } })} className="px-8 py-3 text-base">
          <FileText className="h-4 w-4" /> View Report
        </Btn>
      </div>

    </div>
  );
}
