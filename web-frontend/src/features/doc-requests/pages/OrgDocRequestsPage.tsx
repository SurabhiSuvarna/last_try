import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, FileText, Users, CheckCircle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { docRequestApi, DocRequestTemplate } from '@/services/docRequest.api';

export default function OrgDocRequestsPage() {
    const [templates, setTemplates] = useState<DocRequestTemplate[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        docRequestApi
            .listTemplates()
            .then(setTemplates)
            .catch((e) => setError(e.message))
            .finally(() => setLoading(false));
    }, []);

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-semibold">Document Requests</h1>
                    <p className="text-sm text-muted-foreground">
                        Templates you've created and their fulfillment progress.
                    </p>
                </div>
                <Button asChild>
                    <Link to="/org/doc-requests/agent">
                        <Plus className="mr-2 h-4 w-4" />
                        New AI Request
                    </Link>
                </Button>
            </div>

            {loading && <Skeleton className="h-32 w-full" />}
            {error && <p className="text-sm text-destructive">{error}</p>}

            {!loading && !error && !templates.length && (
                <EmptyState
                    title="No requests yet"
                    description="Use the AI agent to create your first document request."
                />
            )}

            <div className="grid gap-4 md:grid-cols-2">
                {templates.map((t) => {
                    const pct = t.invites_total > 0
                        ? Math.round((t.invites_fulfilled / t.invites_total) * 100)
                        : 0;

                    return (
                        <Link key={t.template_id} to={`/org/doc-requests/${t.template_id}`} className="group">
                            <Card className="transition-shadow hover:shadow-md">
                                <CardHeader className="pb-2">
                                    <CardTitle className="flex items-center gap-2 text-base">
                                        <FileText className="h-4 w-4 text-primary" />
                                        {t.template_name}
                                    </CardTitle>
                                    <CardDescription>
                                        Created {new Date(t.created_at).toLocaleDateString()}
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-2">
                                    <div className="flex flex-wrap gap-1.5">
                                        {t.required_docs.map((d) => (
                                            <Badge key={d} variant="secondary" className="text-xs">
                                                {d}
                                            </Badge>
                                        ))}
                                    </div>
                                    <div className="flex items-center justify-between text-sm text-muted-foreground">
                                        <span className="flex items-center gap-1">
                                            <Users className="h-3 w-3" />
                                            {t.invites_total} invited
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <CheckCircle className="h-3 w-3 text-green-500" />
                                            {t.invites_fulfilled} fulfilled
                                        </span>
                                    </div>
                                    {/* Progress bar */}
                                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                        <div
                                            className="h-full rounded-full bg-primary transition-all"
                                            style={{ width: `${pct}%` }}
                                        />
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <p className="text-xs text-muted-foreground">{pct}% complete</p>
                                        <span className="text-xs text-primary group-hover:underline">View details →</span>
                                    </div>
                                </CardContent>
                            </Card>
                        </Link>
                    );
                })}
            </div>
        </div>
    );
}
