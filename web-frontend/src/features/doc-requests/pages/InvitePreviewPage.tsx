import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
    FileText,
    CheckCircle,
    Clock,
    AlertCircle,
    LogIn,
    ArrowRight,
    Loader2,
    ShieldCheck,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuthSession } from '@/features/auth/hooks/useAuthSession';
import { API_BASE_URL } from '@/lib/apiConfig';

interface InvitePreviewItem {
    item_id: string;
    doc_type: string;
    submitted: boolean;
}

interface InvitePreview {
    invite_token: string;
    template_name: string;
    status: 'PENDING' | 'PARTIALLY_FULFILLED' | 'FULFILLED';
    created_at: string;
    fulfilled_at: string | null;
    items: InvitePreviewItem[];
}

export default function InvitePreviewPage() {
    const { token } = useParams<{ token: string }>();
    const navigate = useNavigate();
    const { isHydrated, isAuthenticated } = useAuthSession();

    const [data, setData] = useState<InvitePreview | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!token) { setError('Invalid link'); setLoading(false); return; }

        fetch(`${API_BASE_URL}/doc-requests/public/invite/${token}`)
            .then((r) => {
                if (!r.ok) throw new Error(r.status === 404 ? 'This invite link is invalid or has expired.' : 'Failed to load request details.');
                return r.json();
            })
            .then(setData)
            .catch((e) => setError(e.message))
            .finally(() => setLoading(false));
    }, [token]);

    if (loading || !isHydrated) {
        return (
            <div className="flex flex-col items-center justify-center py-24 gap-3">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground">Loading request details…</p>
            </div>
        );
    }

    if (error || !data) {
        return (
            <div className="mx-auto max-w-md py-24 text-center">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-destructive/10">
                    <AlertCircle className="h-7 w-7 text-destructive" />
                </div>
                <h2 className="text-xl font-semibold">Invalid Request</h2>
                <p className="mt-2 text-sm text-muted-foreground">{error ?? 'Something went wrong.'}</p>
                <Button variant="outline" className="mt-6" asChild>
                    <Link to="/">Go Home</Link>
                </Button>
            </div>
        );
    }

    const submittedCount = data.items.filter((i) => i.submitted).length;
    const totalCount = data.items.length;
    const isFulfilled = data.status === 'FULFILLED';

    return (
        <div className="mx-auto max-w-lg py-8">
            {/* Badge + title card */}
            <Card className="overflow-hidden">
                {/* Purple gradient header */}
                <div className="bg-gradient-to-br from-indigo-500 to-purple-600 px-6 py-8 text-center text-white">
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm">
                        <FileText className="h-6 w-6" />
                    </div>
                    <h1 className="text-xl font-bold tracking-tight">{data.template_name}</h1>
                    <p className="mt-1.5 text-sm text-white/80">
                        Document verification request
                    </p>
                </div>

                <CardContent className="space-y-5 pt-6">
                    {/* Status banner */}
                    {isFulfilled ? (
                        <div className="flex items-center gap-3 rounded-lg border border-green-500/30 bg-green-500/5 px-4 py-3">
                            <CheckCircle className="h-5 w-5 shrink-0 text-green-500" />
                            <div>
                                <p className="text-sm font-medium text-green-700">All documents submitted</p>
                                <p className="text-xs text-muted-foreground">
                                    Completed {data.fulfilled_at ? new Date(data.fulfilled_at).toLocaleDateString() : ''}
                                </p>
                            </div>
                        </div>
                    ) : (
                        <div className="flex items-center gap-3 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3">
                            <Clock className="h-5 w-5 shrink-0 text-primary" />
                            <div>
                                <p className="text-sm font-medium">Action required</p>
                                <p className="text-xs text-muted-foreground">
                                    {submittedCount} of {totalCount} document{totalCount !== 1 ? 's' : ''} submitted
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Progress bar */}
                    <div className="space-y-1.5">
                        <div className="h-2 w-full overflow-hidden rounded-full bg-muted/60">
                            <div
                                className="h-full rounded-full bg-primary transition-all duration-500"
                                style={{ width: totalCount > 0 ? `${(submittedCount / totalCount) * 100}%` : '0%' }}
                            />
                        </div>
                    </div>

                    {/* Document list */}
                    <div>
                        <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Required Documents
                        </h3>
                        <div className="space-y-2">
                            {data.items.map((item) => (
                                <div
                                    key={item.item_id}
                                    className={`flex items-center gap-3 rounded-lg border px-3.5 py-2.5 ${item.submitted
                                            ? 'border-green-500/30 bg-green-500/5'
                                            : 'border-border bg-muted/20'
                                        }`}
                                >
                                    {item.submitted ? (
                                        <CheckCircle className="h-4 w-4 shrink-0 text-green-500" />
                                    ) : (
                                        <div className="h-4 w-4 shrink-0 rounded-full border-2 border-muted-foreground/40" />
                                    )}
                                    <span className="text-sm font-medium">{item.doc_type}</span>
                                    {item.submitted && (
                                        <Badge className="ml-auto bg-green-500/15 text-green-600 text-[10px] py-0">
                                            Submitted
                                        </Badge>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* CTA */}
                    {!isFulfilled && (
                        <div className="pt-2">
                            {isAuthenticated ? (
                                <Button
                                    className="w-full"
                                    size="lg"
                                    onClick={() => navigate('/doc-requests')}
                                >
                                    <ArrowRight className="mr-2 h-4 w-4" />
                                    Go to My Requests
                                </Button>
                            ) : (
                                <div className="space-y-3">
                                    <Button
                                        className="w-full"
                                        size="lg"
                                        onClick={() => navigate('/signin', { state: { from: `/request/${token}` } })}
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
                    )}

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
