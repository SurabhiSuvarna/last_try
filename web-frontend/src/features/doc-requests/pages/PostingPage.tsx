import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
    CheckCircle,
    Clock,
    AlertCircle,
    LogIn,
    Loader2,
    ShieldCheck,
    ClipboardList,
    Upload,
    XCircle,
    TrendingUp,
    ArrowRight,
    Search,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuthSession } from '@/features/auth/hooks/useAuthSession';
import { docRequestApi, TemplatePosting } from '@/services/docRequest.api';

const PERSONA_URL = import.meta.env.VITE_PERSONA_URL ?? 'http://localhost:3001';

// ── Types ──────────────────────────────────────────────────────────────────────

interface JdClaim {
    claim_type: string;
    value: string;
    verified: boolean;
    status: string;
    source: string;
    matched_by?: string;
}

interface JdVerification {
    total_claims: number;
    verified: number;
    unverified: number;
    trust_score: number | null;
    verdict: string;
    claims: JdClaim[];
}

interface OsintVerificationResult {
    resume_claims?: { employers: string[]; skills: string[]; education: string[] };
    requirements?: string[];
    verification: JdVerification;
}

type Step = 'upload' | 'scanning' | 'results';

// ── Helpers ────────────────────────────────────────────────────────────────────

function getTrustColor(score: number | null) {
    if (score === null) return 'text-muted-foreground';
    if (score >= 0.75) return 'text-emerald-500';
    if (score >= 0.5) return 'text-amber-500';
    return 'text-red-500';
}

function getTrustBg(score: number | null) {
    if (score === null) return 'bg-muted/30 border-border';
    if (score >= 0.75) return 'bg-emerald-500/10 border-emerald-500/30';
    if (score >= 0.5) return 'bg-amber-500/10 border-amber-500/30';
    return 'bg-red-500/10 border-red-500/30';
}

// Match a required doc to an unverified claim by whole-word matching
function docNeedsUpload(docType: string, unverifiedClaims: JdClaim[]): boolean {
    const stopwords = new Set(['certificate', 'document', 'documents', 'proof', 'resume', 'report', 'form', 'skill', 'course', 'training']);
    const normalize = (value: string) => value.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

    const docWords = normalize(docType).filter((word) => !stopwords.has(word));

    return unverifiedClaims.some((claim) => {
        const claimWords = normalize(claim.value).filter((word) => !stopwords.has(word));

        // require at least one exact non-stopword token match
        return docWords.some((word) => claimWords.includes(word));
    });
}

// ── Step 1: Resume Upload ──────────────────────────────────────────────────────

function ResumeUploadStep({
    resumeFile,
    onFileSelect,
    onApply,
    applying,
    applyError,
    isAuthenticated,
    onSignIn,
}: {
    resumeFile: File | null;
    onFileSelect: (f: File) => void;
    onApply: () => void;
    applying: boolean;
    applyError: string | null;
    isAuthenticated: boolean;
    onSignIn: () => void;
}) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [dragOver, setDragOver] = useState(false);

    function handleDrop(e: React.DragEvent) {
        e.preventDefault();
        setDragOver(false);
        const file = e.dataTransfer.files[0];
        if (file) onFileSelect(file);
    }

    return (
        <div className="space-y-5">
            <div>
                <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Upload Your Resume
                </h3>
                <div
                    onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={`cursor-pointer rounded-xl border-2 border-dashed px-4 py-10 text-center transition-all ${
                        dragOver
                            ? 'border-primary bg-primary/5'
                            : resumeFile
                            ? 'border-emerald-500/60 bg-emerald-500/5'
                            : 'border-border bg-muted/10 hover:border-primary/50 hover:bg-primary/5'
                    }`}
                >
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,.docx"
                        className="hidden"
                        onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) onFileSelect(file);
                        }}
                    />
                    {resumeFile ? (
                        <div className="flex items-center justify-center gap-3">
                            <CheckCircle className="h-7 w-7 text-emerald-500 shrink-0" />
                            <div className="text-left">
                                <p className="text-sm font-semibold text-emerald-600">{resumeFile.name}</p>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                    {(resumeFile.size / 1024).toFixed(0)} KB · Click to change
                                </p>
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center gap-3">
                            <Upload className="h-10 w-10 text-muted-foreground/40" />
                            <div>
                                <p className="text-sm font-semibold">Drop your resume here</p>
                                <p className="text-xs text-muted-foreground mt-1">PDF or DOCX · up to 10MB</p>
                            </div>
                        </div>
                    )}
                </div>
                <p className="mt-2 text-xs text-muted-foreground text-center">
                    Your resume is used to verify your skills against job requirements via OSINT
                </p>
            </div>

            {applyError && (
                <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2">
                    <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
                    <p className="text-xs text-destructive">{applyError}</p>
                </div>
            )}

            {isAuthenticated ? (
                <Button className="w-full" size="lg" onClick={onApply} disabled={applying || !resumeFile}>
                    {applying
                        ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Processing…</>
                        : <><ShieldCheck className="mr-2 h-4 w-4" />Apply & Verify Resume</>
                    }
                </Button>
            ) : (
                <div className="space-y-3">
                    <Button className="w-full" size="lg" onClick={onSignIn}>
                        <LogIn className="mr-2 h-4 w-4" />Sign In to Apply
                    </Button>
                    <p className="text-center text-xs text-muted-foreground">
                        Don't have an account?{' '}
                        <Link to="/signup" className="text-primary hover:underline">Sign up</Link>
                    </p>
                </div>
            )}
        </div>
    );
}

// ── Step 2: Scanning ───────────────────────────────────────────────────────────

function ScanningStep({ fileName }: { fileName: string }) {
    const steps = [
        { label: 'Parsing resume', done: true },
        { label: 'Running OSINT — scraping public profiles', done: false, active: true },
        { label: 'Verifying claims against job requirements', done: false },
    ];

    return (
        <div className="space-y-6 py-2">
            <div className="text-center space-y-2">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 ring-4 ring-primary/5">
                    <Search className="h-8 w-8 text-primary animate-pulse" />
                </div>
                <p className="text-sm font-semibold">Scanning your profile…</p>
                <p className="text-xs text-muted-foreground truncate max-w-xs mx-auto">{fileName}</p>
            </div>

            <div className="space-y-3">
                {steps.map((step, i) => (
                    <div key={i} className="flex items-center gap-3">
                        <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition-all ${
                            step.done
                                ? 'border-emerald-500 bg-emerald-500'
                                : step.active
                                ? 'border-primary bg-primary/10'
                                : 'border-muted-foreground/20 bg-muted/10'
                        }`}>
                            {step.done
                                ? <CheckCircle className="h-4 w-4 text-white" />
                                : step.active
                                ? <Loader2 className="h-3.5 w-3.5 text-primary animate-spin" />
                                : <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/30" />
                            }
                        </div>
                        <span className={`text-sm ${
                            step.done
                                ? 'text-emerald-600 font-medium'
                                : step.active
                                ? 'text-foreground font-semibold'
                                : 'text-muted-foreground'
                        }`}>
                            {step.label}
                        </span>
                    </div>
                ))}
            </div>

            <p className="text-center text-xs text-muted-foreground">This may take up to 30 seconds…</p>
        </div>
    );
}

// ── Step 3: Results ────────────────────────────────────────────────────────────

function ResultsStep({
    result,
    requiredDocs,
    onContinue,
}: {
    result: OsintVerificationResult;
    requiredDocs: { item_id: string; doc_type: string }[];
    onContinue: () => void;
}) {
    const { verification } = result;
    const score = verification.trust_score;
    const pct = score !== null ? Math.round(score * 100) : null;
    const verifiedClaims = verification.claims.filter(c => c.verified);
    const unverifiedClaims = verification.claims.filter(c => !c.verified);
    const hasNoData = verification.total_claims === 0;

    // Only show docs that correspond to unverified claims
    const docsToUpload = unverifiedClaims.length > 0
        ? requiredDocs.filter(doc => docNeedsUpload(doc.doc_type, unverifiedClaims))
        : [];

    // Fallback: if fuzzy match found nothing but claims are unverified, show all required docs
    const pendingDocs = docsToUpload.length > 0
        ? docsToUpload
        : unverifiedClaims.length > 0
        ? requiredDocs
        : [];

    return (
        <div className="space-y-5">
            {/* Trust score card */}
            <div className={`rounded-xl border p-4 space-y-3 ${getTrustBg(score)}`}>
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <TrendingUp className={`h-5 w-5 ${getTrustColor(score)}`} />
                        <span className="text-sm font-semibold">OSINT Verification Score</span>
                    </div>
                    {pct !== null && (
                        <span className={`text-3xl font-bold tabular-nums ${getTrustColor(score)}`}>
                            {pct}%
                        </span>
                    )}
                </div>

                <p className="text-xs text-muted-foreground italic">{verification.verdict}</p>

                {pct !== null && (
                    <div className="h-2 w-full rounded-full bg-black/10 overflow-hidden">
                        <div
                            className={`h-full rounded-full transition-all duration-1000 ${
                                pct >= 75 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-500' : 'bg-red-500'
                            }`}
                            style={{ width: `${pct}%` }}
                        />
                    </div>
                )}

                <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-background/50 px-2 py-2.5">
                        <p className="text-xl font-bold">{verification.total_claims}</p>
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Checked</p>
                    </div>
                    <div className="rounded-lg bg-emerald-500/10 px-2 py-2.5">
                        <p className="text-xl font-bold text-emerald-500">{verification.verified}</p>
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Verified</p>
                    </div>
                    <div className="rounded-lg bg-red-500/10 px-2 py-2.5">
                        <p className="text-xl font-bold text-red-500">{verification.unverified}</p>
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Unverified</p>
                    </div>
                </div>
            </div>

            {/* No data fallback */}
            {hasNoData && (
                <div className="rounded-lg border border-border bg-muted/10 px-4 py-3 text-center">
                    <p className="text-sm text-muted-foreground">
                        OSINT scan complete — no matching public profile data found for your resume.
                    </p>
                </div>
            )}

            {/* Verified claims */}
            {verifiedClaims.length > 0 && (
                <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 mb-2">
                        ✅ Verified by OSINT
                    </p>
                    <div className="space-y-1.5">
                        {verifiedClaims.map((claim, i) => (
                            <div key={i} className="flex items-center gap-2.5 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2.5">
                                <CheckCircle className="h-4 w-4 shrink-0 text-emerald-500" />
                                <span className="text-xs font-medium flex-1">{claim.value}</span>
                                {claim.matched_by && (
                                    <span className="text-[10px] text-muted-foreground shrink-0 bg-muted/30 px-1.5 py-0.5 rounded">
                                        {claim.matched_by}
                                    </span>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Unverified claims */}
            {unverifiedClaims.length > 0 && (
                <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-red-500 mb-2">
                        ❌ Could Not Verify
                    </p>
                    <div className="space-y-1.5">
                        {unverifiedClaims.map((claim, i) => (
                            <div key={i} className="flex items-center gap-2.5 rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2.5">
                                <XCircle className="h-4 w-4 shrink-0 text-red-500" />
                                <span className="text-xs font-medium flex-1">{claim.value}</span>
                                <Badge variant="outline" className="text-[10px] shrink-0 border-red-400/40 text-red-500 px-1.5">
                                    Needs docs
                                </Badge>
                            </div>
                        ))}
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                        You'll need to upload supporting documents for the unverified items below.
                    </p>
                </div>
            )}

            {/* Docs to upload — only when there are unverified claims */}
            {/* Required docs — only unverified ones */}
{unverifiedClaims.length > 0 && (
<div>
    <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Documents Needed for Unverified Items
    </h3>
    <div className="space-y-2">
        {requiredDocs
            .filter((doc) => docNeedsUpload(doc.doc_type, unverifiedClaims))
            .map((doc) => (
                <div key={doc.item_id} className="flex items-center gap-3 rounded-lg border border-border bg-muted/20 px-3.5 py-2.5">
                    <div className="h-4 w-4 shrink-0 rounded-full border-2 border-muted-foreground/40" />
                    <span className="text-sm font-medium">{doc.doc_type}</span>
                    <Badge variant="outline" className="ml-auto text-[10px] py-0 text-muted-foreground border-muted-foreground/30">
                        Required
                    </Badge>
                </div>
            ))
        }
    </div>
</div>
)}

            {/* All verified — no docs needed */}
            {unverifiedClaims.length === 0 && verification.total_claims > 0 && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-4 py-3 text-center">
                    <p className="text-sm font-medium text-emerald-600">All requirements verified!</p>
                    <p className="text-xs text-muted-foreground mt-1">
                        No additional documents needed. You can proceed to your application.
                    </p>
                </div>
            )}

            <Button className="w-full" size="lg" onClick={onContinue}>
                {unverifiedClaims.length > 0 ? 'Upload Pending Documents' : 'View My Application'}
                <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
        </div>
    );
}

// ── Main Page ──────────────────────────────────────────────────────────────────

export default function PostingPage() {
    const { templateId } = useParams<{ templateId: string }>();
    const navigate = useNavigate();
    const { isHydrated, isAuthenticated } = useAuthSession();

    const [data, setData] = useState<TemplatePosting | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [step, setStep] = useState<Step>('upload');
    const [resumeFile, setResumeFile] = useState<File | null>(null);
    const [applying, setApplying] = useState(false);
    const [applyError, setApplyError] = useState<string | null>(null);
    const [verificationResult, setVerificationResult] = useState<OsintVerificationResult | null>(null);
    const [inviteId, setInviteId] = useState<string | null>(null);
    const [pendingDocumentTypes, setPendingDocumentTypes] = useState<string[] | null>(null);

    const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

    useEffect(() => {
        if (!templateId) { setError('Invalid posting link'); setLoading(false); return; }
        docRequestApi
            .getPosting(templateId)
            .then(setData)
            .catch((e: Error) => setError(e.message))
            .finally(() => setLoading(false));
    }, [templateId]);

    useEffect(() => {
        return () => { if (pollRef.current) clearInterval(pollRef.current); };
    }, []);

    function handleFileSelect(file: File) {
        if (!file.name.match(/\.(pdf|docx)$/i)) {
            setApplyError('Please upload a PDF or DOCX resume.');
            return;
        }
        setResumeFile(file);
        setApplyError(null);
    }

    async function handleApply() {
        if (!templateId || !resumeFile) return;
        if (!isAuthenticated) {
            navigate('/signin', { state: { from: `/posting/${templateId}` } });
            return;
        }

        setApplying(true);
        setApplyError(null);
        setStep('scanning');

        try {
            const result = await docRequestApi.selfApplyWithResume(templateId, resumeFile);
            setInviteId(result.invite_id);

            if (result.verification) {
                setVerificationResult(result.verification);

                const unverifiedClaims = result.verification.verification.claims.filter((claim) => !claim.verified);
                const pendingDocs = data?.required_docs
                    .filter((doc) => docNeedsUpload(doc.doc_type, unverifiedClaims))
                    .map((doc) => doc.doc_type) ?? [];
                setPendingDocumentTypes(pendingDocs);

                setStep('results');
                return;
            }

            // Poll persona server every 2s for up to 40s
            let attempts = 0;
            const maxAttempts = 20;

            pollRef.current = setInterval(async () => {
                attempts++;
                try {
                    const res = await fetch(`${PERSONA_URL}/reports`);
                    if (!res.ok) return;

                    const reports: any[] = await res.json();
                    if (!reports.length) return;

                    const latest = reports.sort((a, b) =>
                        new Date(b.generated_at).getTime() - new Date(a.generated_at).getTime()
                    )[0];

                    if (!latest?.entity_id) return;

                    const fullRes = await fetch(`${PERSONA_URL}/reports/${latest.entity_id}`);
                    if (!fullRes.ok) return;

                    const full = await fullRes.json();
                    const rv = full.resume_verification;

                    if (rv?.verification) {
                        clearInterval(pollRef.current!);
                        pollRef.current = null;
                        setVerificationResult(rv as OsintVerificationResult);

                        const unverifiedClaims = (rv as OsintVerificationResult).verification.claims.filter((claim) => !claim.verified);
                        const pendingDocs = data?.required_docs
                            .filter((doc) => docNeedsUpload(doc.doc_type, unverifiedClaims))
                            .map((doc) => doc.doc_type) ?? [];
                        setPendingDocumentTypes(pendingDocs);

                        setStep('results');
                    }
                } catch {
                    // keep polling silently
                }

                if (attempts >= maxAttempts) {
                    clearInterval(pollRef.current!);
                    pollRef.current = null;
                    const params = new URLSearchParams();
                    params.set('invite', result.invite_id);
                    params.set('source', 'posting');
                    if (pendingDocumentTypes?.length) {
                        params.set('pending', JSON.stringify(pendingDocumentTypes));
                    }
                    navigate(`/doc-requests?${params.toString()}`);
                }
            }, 2000);

        } catch (e: unknown) {
            setApplyError(e instanceof Error ? e.message : 'Could not apply. Please try again.');
            setStep('upload');
        } finally {
            setApplying(false);
        }
    }

    function handleContinue() {
        if (inviteId) {
            const params = new URLSearchParams();
            params.set('invite', inviteId);
            params.set('source', 'posting');
            if (pendingDocumentTypes?.length) {
                params.set('pending', JSON.stringify(pendingDocumentTypes));
            }
            navigate(`/doc-requests?${params.toString()}`);
        }
    }

    if (loading || !isHydrated) {
        return (
            <div className="flex flex-col items-center justify-center py-24 gap-3">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground">Loading posting details…</p>
            </div>
        );
    }

    if (error || !data) {
        return (
            <div className="mx-auto max-w-md py-24 text-center">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-destructive/10">
                    <AlertCircle className="h-7 w-7 text-destructive" />
                </div>
                <h2 className="text-xl font-semibold">Posting Not Found</h2>
                <p className="mt-2 text-sm text-muted-foreground">{error ?? 'This posting link is invalid or has expired.'}</p>
                <Button variant="outline" className="mt-6" asChild>
                    <Link to="/">Go Home</Link>
                </Button>
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-lg py-8">
            <Card className="overflow-hidden">
                <div className="bg-gradient-to-br from-violet-600 to-indigo-600 px-6 py-8 text-center text-white">
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm">
                        <ClipboardList className="h-6 w-6" />
                    </div>
                    <h1 className="text-xl font-bold tracking-tight">{data.template_name}</h1>
                    <p className="mt-1.5 text-sm text-white/80">Public job posting · document request</p>
                    <p className="mt-1 text-xs text-white/60">
                        Posted {new Date(data.created_at).toLocaleDateString()}
                    </p>
                </div>

                <CardContent className="space-y-5 pt-6">
                    <div className="flex items-center gap-3 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3">
                        <Clock className="h-5 w-5 shrink-0 text-primary" />
                        <div>
                            <p className="text-sm font-medium">Open for submissions</p>
                            <p className="text-xs text-muted-foreground">
                                {data.required_docs.length} document{data.required_docs.length !== 1 ? 's' : ''} required
                            </p>
                        </div>
                    </div>

                    {step === 'upload' && (
                        <ResumeUploadStep
                            resumeFile={resumeFile}
                            onFileSelect={handleFileSelect}
                            onApply={handleApply}
                            applying={applying}
                            applyError={applyError}
                            isAuthenticated={isAuthenticated}
                            onSignIn={() => navigate('/signin', { state: { from: `/posting/${templateId}` } })}
                        />
                    )}

                    {step === 'scanning' && (
                        <ScanningStep fileName={resumeFile?.name ?? 'resume'} />
                    )}

                    {step === 'results' && verificationResult && (
                        <ResultsStep
                            result={verificationResult}
                            requiredDocs={data.required_docs}
                            onContinue={handleContinue}
                        />
                    )}

                    <div className="flex items-center justify-center gap-1.5 pt-1 text-xs text-muted-foreground">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Secured by Certisure · Documents are encrypted and stored on IPFS
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}