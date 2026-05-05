import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    AlertCircle,
    ArrowRight,
    Building2,
    ClipboardList,
    FileText,
    Loader2,
    Search,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/empty-state';
import { docRequestApi, TemplatePosting } from '@/services/docRequest.api';

export default function PublicPostingsPage() {
    const [postings, setPostings] = useState<TemplatePosting[]>([]);
    const [query, setQuery] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        docRequestApi
            .listPublicPostings()
            .then(setPostings)
            .catch((e: Error) => setError(e.message))
            .finally(() => setLoading(false));
    }, []);

    const filteredPostings = useMemo(() => {
        const normalizedQuery = query.trim().toLowerCase();
        if (!normalizedQuery) return postings;

        return postings.filter((posting) => {
            const searchableText = [
                posting.template_name,
                posting.organization_name,
                ...posting.required_docs.map((doc) => doc.doc_type),
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();

            return searchableText.includes(normalizedQuery);
        });
    }, [postings, query]);

    return (
        <div className="mx-auto w-full max-w-5xl py-8">
            <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                <div>
                    <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-border bg-muted/30 px-3 py-1 text-xs font-medium text-muted-foreground">
                        <ClipboardList className="h-3.5 w-3.5" />
                        Public applications
                    </div>
                    <h1 className="text-3xl font-semibold tracking-tight">Public job postings</h1>
                    <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                        Browse open applications and complete the required document request from your Certisure vault.
                    </p>
                </div>

                <div className="relative w-full md:w-80">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Search postings"
                        className="pl-9"
                    />
                </div>
            </div>

            {loading && (
                <div className="flex items-center justify-center py-20 text-sm text-muted-foreground">
                    <Loader2 className="mr-2 h-5 w-5 animate-spin text-primary" />
                    Loading public job postings
                </div>
            )}

            {error && (
                <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                    <AlertCircle className="h-4 w-4" />
                    {error}
                </div>
            )}

            {!loading && !error && postings.length === 0 && (
                <EmptyState
                    title="No public postings yet"
                    description="Open applications will appear here once organizations publish document requests."
                />
            )}

            {!loading && !error && postings.length > 0 && filteredPostings.length === 0 && (
                <EmptyState
                    title="No matching postings"
                    description="Try searching by organization, request name, or required document."
                />
            )}

            <div className="space-y-3">
                {filteredPostings.map((posting) => (
                    <Card key={posting.template_id} className="transition-shadow hover:shadow-md">
                        <CardContent className="grid gap-4 p-5 md:grid-cols-[1fr_auto] md:items-center">
                            <div className="min-w-0">
                                <div className="mb-2 flex flex-wrap items-center gap-2">
                                    <Badge variant="outline" className="gap-1 text-xs">
                                        <FileText className="h-3 w-3" />
                                        {posting.required_docs.length} document{posting.required_docs.length !== 1 ? 's' : ''}
                                    </Badge>
                                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                        <Building2 className="h-3.5 w-3.5" />
                                        {posting.organization_name ?? 'Certisure organization'}
                                    </span>
                                    <span className="text-xs text-muted-foreground">
                                        Posted {new Date(posting.created_at).toLocaleDateString()}
                                    </span>
                                </div>

                                <h2 className="truncate text-lg font-semibold">{posting.template_name}</h2>

                                <div className="mt-3 flex flex-wrap gap-1.5">
                                    {posting.required_docs.map((doc) => (
                                        <Badge key={doc.item_id} variant="secondary" className="text-xs">
                                            {doc.doc_type}
                                        </Badge>
                                    ))}
                                </div>
                            </div>

                            <Button asChild className="w-full md:w-auto">
                                <Link to={`/posting/${posting.template_id}`}>
                                    View posting
                                    <ArrowRight className="ml-2 h-4 w-4" />
                                </Link>
                            </Button>
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>
    );
}
