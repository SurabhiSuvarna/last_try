import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
    FileText,
    CheckCircle,
    Clock,
    AlertCircle,
    LogIn,
    Loader2,
    ShieldCheck,
    ClipboardList,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuthSession } from '@/features/auth/hooks/useAuthSession';
import { docRequestApi, TemplatePosting } from '@/services/docRequest.api';

export default function PostingPage() {
    const { templateId } = useParams<{ templateId: string }>();
    const navigate = useNavigate();
    const { isHydrated, isAuthenticated } = useAuthSession();

    const [data, setData] = useState<TemplatePosting | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [applying, setApplying] = useState(false);
    const [applyError, setApplyError] = useState<string | null>(null);

    useEffect(() => {
        if (!templateId) { setError('Invalid posting link'); setLoading(false); return; }
        docRequestApi
            .getPosting(templateId)
            .then(setData)
            .catch((e: Error) => setError(e.message))
            .finally(() => setLoading(false));
    }, [templateId]);

    async function handleApply() {
        if (!templateId) return;
        if (!isAuthenticated) {
            navigate('/signin', { state: { from: `/posting/${templateId}` } });
            return;
        }
        setApplying(true);
        setApplyError(null);
        try {
            const result = await docRequestApi.selfApply(templateId);
            navigate(`/doc-requests?invite=${encodeURIComponent(result.invite_id)}&source=posting`);
        } catch (e: unknown) {
            setApplyError(e instanceof Error ? e.message : 'Could not apply. Please try again.');
        } finally {
            setApplying(false);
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
                {/* Header */}
                <div className="bg-gradient-to-br from-violet-600 to-indigo-600 px-6 py-8 text-center text-white">
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm">
                        <ClipboardList className="h-6 w-6" />
                    </div>
                    <h1 className="text-xl font-bold tracking-tight">{data.template_name}</h1>
                    <p className="mt-1.5 text-sm text-white/80">
                        Public job posting · document request
                    </p>
                    <p className="mt-1 text-xs text-white/60">
                        Posted {new Date(data.created_at).toLocaleDateString()}
                    </p>
                </div>

                <CardContent className="space-y-5 pt-6">
                    {/* Status banner */}
                    <div className="flex items-center gap-3 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3">
                        <Clock className="h-5 w-5 shrink-0 text-primary" />
                        <div>
                            <p className="text-sm font-medium">Open for submissions</p>
                            <p className="text-xs text-muted-foreground">
                                {data.required_docs.length} document{data.required_docs.length !== 1 ? 's' : ''} required
                            </p>
                        </div>
                    </div>

                    {/* Required documents */}
                    <div>
                        <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Required Documents
                        </h3>
                        <div className="space-y-2">
                            {data.required_docs.map((doc) => (
                                <div
                                    key={doc.item_id}
                                    className="flex items-center gap-3 rounded-lg border border-border bg-muted/20 px-3.5 py-2.5"
                                >
                                    <div className="h-4 w-4 shrink-0 rounded-full border-2 border-muted-foreground/40" />
                                    <span className="text-sm font-medium">{doc.doc_type}</span>
                                    <Badge
                                        variant="outline"
                                        className="ml-auto text-[10px] py-0 text-muted-foreground border-muted-foreground/30"
                                    >
                                        Required
                                    </Badge>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* How it works */}
                    <div className="rounded-lg border border-border bg-muted/10 px-4 py-3 space-y-1.5">
                        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">How it works</p>
                        <div className="flex items-start gap-2 text-xs text-muted-foreground">
                            <CheckCircle className="h-3.5 w-3.5 mt-0.5 shrink-0 text-primary" />
                            <span>Sign in to your Certisure account</span>
                        </div>
                        <div className="flex items-start gap-2 text-xs text-muted-foreground">
                            <CheckCircle className="h-3.5 w-3.5 mt-0.5 shrink-0 text-primary" />
                            <span>Submit each required document from your vault</span>
                        </div>
                        <div className="flex items-start gap-2 text-xs text-muted-foreground">
                            <CheckCircle className="h-3.5 w-3.5 mt-0.5 shrink-0 text-primary" />
                            <span>Documents are verified and securely shared</span>
                        </div>
                    </div>

                    {/* Error */}
                    {applyError && (
                        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2">
                            <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
                            <p className="text-xs text-destructive">{applyError}</p>
                        </div>
                    )}

                    {/* CTA */}
                    <div className="pt-1">
                        {isAuthenticated ? (
                            <Button
                                id="posting-apply-btn"
                                className="w-full"
                                size="lg"
                                onClick={handleApply}
                                disabled={applying}
                            >
                                {applying
                                    ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Applying…</>
                                    : <><FileText className="mr-2 h-4 w-4" />Submit Documents</>
                                }
                            </Button>
                        ) : (
                            <div className="space-y-3">
                                <Button
                                    id="posting-signin-btn"
                                    className="w-full"
                                    size="lg"
                                    onClick={handleApply}
                                >
                                    <LogIn className="mr-2 h-4 w-4" />
                                    Sign In to Submit Documents
                                </Button>
                                <p className="text-center text-xs text-muted-foreground">
                                    Don't have an account?{' '}
                                    <Link to="/signup" className="text-primary hover:underline">
                                        Sign up
                                    </Link>
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Security footer */}
                    <div className="flex items-center justify-center gap-1.5 pt-1 text-xs text-muted-foreground">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Secured by Certisure · Documents are encrypted and stored on IPFS
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
