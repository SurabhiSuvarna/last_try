import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, Copy, ExternalLink, Loader2, Mail, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { CreatedDirectShareSession, DirectShareAsset, docRequestApi } from '@/services/docRequest.api';

const EXPIRY_PRESETS = [
    { label: '30 min', hours: 0, minutes: 30 },
    { label: '1 hr', hours: 1, minutes: 0 },
    { label: '6 hrs', hours: 6, minutes: 0 },
    { label: '24 hrs', hours: 24, minutes: 0 },
    { label: '3 days', hours: 72, minutes: 0 },
    { label: '7 days', hours: 168, minutes: 0 },
];

function parseRecipientEmails(input: string): string[] {
    return [...new Set(input.split(/[\s,;]+/g).map((email) => email.trim()).filter(Boolean))];
}

function toErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Unknown error';
}

export default function UserDirectSharePage() {
    const [assets, setAssets] = useState<DirectShareAsset[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [selectedByAssetId, setSelectedByAssetId] = useState<Record<string, boolean>>({});
    const [expiryHours, setExpiryHours] = useState<number>(24);
    const [expiryMinutes, setExpiryMinutes] = useState<number>(0);
    const [recipientInput, setRecipientInput] = useState('');

    const [creating, setCreating] = useState(false);
    const [createdSession, setCreatedSession] = useState<CreatedDirectShareSession | null>(null);
    const [copied, setCopied] = useState<'link' | 'key' | null>(null);

    function refresh() {
        setLoading(true);
        setError(null);

        docRequestApi
            .listVerifiedAssetsForUserShare()
            .then((rows) => {
                setAssets(rows);
                setSelectedByAssetId((previous) => {
                    const next: Record<string, boolean> = {};
                    const validAssetIds = new Set(rows.map((row) => row.asset_id));

                    for (const [assetId, selected] of Object.entries(previous)) {
                        if (selected && validAssetIds.has(assetId)) {
                            next[assetId] = true;
                        }
                    }

                    return next;
                });
            })
            .catch((err: unknown) => setError(toErrorMessage(err)))
            .finally(() => setLoading(false));
    }

    useEffect(() => {
        refresh();
    }, []);

    const selectedAssetIds = useMemo(
        () =>
            Object.entries(selectedByAssetId)
                .filter(([, selected]) => selected)
                .map(([assetId]) => assetId),
        [selectedByAssetId],
    );

    const selectedCount = selectedAssetIds.length;

    async function handleCopy(kind: 'link' | 'key', value: string) {
        try {
            await navigator.clipboard.writeText(value);
            setCopied(kind);
            window.setTimeout(() => setCopied(null), 2000);
        } catch {
            setCopied(null);
        }
    }

    async function handleCreateSession() {
        if (!selectedAssetIds.length) {
            setError('Select at least one document to continue.');
            return;
        }

        setCreating(true);
        setError(null);

        try {
            const recipientEmails = parseRecipientEmails(recipientInput);
            const totalMinutes = Math.max(1, expiryHours * 60 + expiryMinutes);
            const session = await docRequestApi.createDirectShareSession({
                asset_ids: selectedAssetIds,
                expires_in_minutes: totalMinutes,
                recipient_emails: recipientEmails.length ? recipientEmails : undefined,
            });
            setCreatedSession(session);
        } catch (err: unknown) {
            setError(toErrorMessage(err));
        } finally {
            setCreating(false);
        }
    }

    function setAllSelection(value: boolean) {
        const next: Record<string, boolean> = {};
        for (const asset of assets) {
            next[asset.asset_id] = value;
        }
        setSelectedByAssetId(next);
    }

    return (
        <div className="space-y-6">
            <div className="space-y-1">
                <h1 className="text-2xl font-semibold">Direct Document Sharing</h1>
                <p className="text-sm text-muted-foreground">
                    Select your verified documents and generate a temporary secure link/key. Optionally email recipients directly.
                </p>
            </div>

            {createdSession && (
                <Card className="border-green-500/30 bg-green-500/5">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base text-green-700">
                            <CheckCircle2 className="h-5 w-5" />
                            Temporary share session created
                        </CardTitle>
                        <CardDescription>
                            Expires {new Date(createdSession.expires_at).toLocaleString()}.
                            {createdSession.recipients_total > 0 &&
                                ` Emails sent: ${createdSession.emails_sent}/${createdSession.recipients_total}.`}
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid gap-3 md:grid-cols-2">
                            <div className="rounded-lg border bg-background p-3">
                                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Access Link</p>
                                <p className="break-all text-sm">{createdSession.access_link}</p>
                                <div className="mt-2 flex gap-2">
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => handleCopy('link', createdSession.access_link)}
                                    >
                                        <Copy className="mr-1.5 h-3.5 w-3.5" />
                                        {copied === 'link' ? 'Copied' : 'Copy link'}
                                    </Button>
                                    <Button size="sm" variant="outline" asChild>
                                        <a href={createdSession.access_link} target="_blank" rel="noreferrer">
                                            <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                                            Open
                                        </a>
                                    </Button>
                                </div>
                            </div>

                            <div className="rounded-lg border bg-background p-3">
                                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Access Key</p>
                                <p className="font-mono text-sm">{createdSession.access_key}</p>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    className="mt-2"
                                    onClick={() => handleCopy('key', createdSession.access_key)}
                                >
                                    <Copy className="mr-1.5 h-3.5 w-3.5" />
                                    {copied === 'key' ? 'Copied' : 'Copy key'}
                                </Button>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Included documents</p>
                            <div className="grid gap-2 md:grid-cols-2">
                                {createdSession.shared_documents.map((doc) => (
                                    <div key={doc.asset_id} className="rounded-md border bg-background px-3 py-2 text-sm">
                                        <p className="font-medium">{doc.title}</p>
                                        <p className="text-xs text-muted-foreground">{doc.type || 'Document'}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </CardContent>
                </Card>
            )}

            <Card>
                <CardHeader>
                    <CardTitle className="text-base">Select Documents</CardTitle>
                    <CardDescription>Only verified vault documents are available for temporary sharing.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    {loading && (
                        <div className="space-y-3">
                            <Skeleton className="h-12 w-full rounded-lg" />
                            <Skeleton className="h-12 w-full rounded-lg" />
                            <Skeleton className="h-12 w-full rounded-lg" />
                        </div>
                    )}

                    {!loading && !assets.length && (
                        <EmptyState
                            title="No verified documents found"
                            description="Upload or issue verified documents first, then return here to share them temporarily."
                        />
                    )}

                    {!loading && !!assets.length && (
                        <>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-sm text-muted-foreground">
                                    {selectedCount} selected out of {assets.length}
                                </p>
                                <div className="flex gap-2">
                                    <Button size="sm" variant="outline" onClick={() => setAllSelection(true)}>
                                        Select all
                                    </Button>
                                    <Button size="sm" variant="outline" onClick={() => setAllSelection(false)}>
                                        Clear
                                    </Button>
                                </div>
                            </div>

                            <div className="max-h-[360px] overflow-auto rounded-lg border">
                                <table className="w-full text-sm">
                                    <thead className="sticky top-0 bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Share</th>
                                            <th className="px-3 py-2 text-left">Title</th>
                                            <th className="px-3 py-2 text-left">Type</th>
                                            <th className="px-3 py-2 text-left">Created</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {assets.map((asset) => (
                                            <tr key={asset.asset_id} className="border-t">
                                                <td className="px-3 py-2">
                                                    <Checkbox
                                                        checked={!!selectedByAssetId[asset.asset_id]}
                                                        onCheckedChange={(checked) =>
                                                            setSelectedByAssetId((previous) => ({
                                                                ...previous,
                                                                [asset.asset_id]: !!checked,
                                                            }))
                                                        }
                                                    />
                                                </td>
                                                <td className="px-3 py-2">
                                                    <div className="font-medium">{asset.title}</div>
                                                </td>
                                                <td className="px-3 py-2">
                                                    <Badge variant="outline">{asset.type || 'Document'}</Badge>
                                                </td>
                                                <td className="px-3 py-2 text-muted-foreground">
                                                    {new Date(asset.created_at).toLocaleDateString()}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="text-base">Share Settings</CardTitle>
                    <CardDescription>Set expiry and optionally send the link + key by email.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-4 rounded-xl border border-white/5 bg-white/[0.02] p-4 shadow-inner">
                        <div className="flex items-center gap-2 mb-2">
                            <Clock className="h-4 w-4 text-primary" />
                            <span className="text-sm font-semibold text-white tracking-wide">Expiry Duration</span>
                        </div>

                        {/* Quick-pick chips */}
                        <div className="flex flex-wrap gap-2 mb-4">
                            {EXPIRY_PRESETS.map((p) => {
                                const active = expiryHours === p.hours && expiryMinutes === p.minutes;
                                return (
                                    <button
                                        key={p.label}
                                        type="button"
                                        onClick={() => { setExpiryHours(p.hours); setExpiryMinutes(p.minutes); }}
                                        className={`rounded-full px-4 py-1.5 text-xs font-medium transition-all duration-300 ${
                                            active
                                                ? 'bg-primary text-primary-foreground shadow-[0_0_15px_rgba(var(--primary),0.3)] border border-primary/50'
                                                : 'bg-white/5 text-gray-400 border border-white/10 hover:bg-white/10 hover:text-white hover:border-white/20'
                                        }`}
                                    >
                                        {p.label}
                                    </button>
                                );
                            })}
                        </div>

                        {/* Manual hours + minutes */}
                        <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-white/10">
                            <span className="text-xs text-muted-foreground uppercase tracking-widest mr-2">Custom</span>
                            
                            <div className="flex items-center bg-black/40 border border-white/10 rounded-lg overflow-hidden focus-within:border-primary/50 focus-within:ring-1 focus-within:ring-primary/20 transition-all">
                                <Input
                                    type="number"
                                    min={0}
                                    max={8760}
                                    value={expiryHours}
                                    onChange={(e) => setExpiryHours(Math.max(0, Number(e.target.value)))}
                                    className="w-16 text-center border-0 bg-transparent text-white focus-visible:ring-0 rounded-none hide-number-spinners"
                                />
                                <span className="text-xs text-gray-500 font-medium px-3 bg-white/5 h-full flex items-center border-l border-white/10">hrs</span>
                            </div>

                            <div className="flex items-center bg-black/40 border border-white/10 rounded-lg overflow-hidden focus-within:border-primary/50 focus-within:ring-1 focus-within:ring-primary/20 transition-all">
                                <Input
                                    type="number"
                                    min={0}
                                    max={59}
                                    value={expiryMinutes}
                                    onChange={(e) => setExpiryMinutes(Math.min(59, Math.max(0, Number(e.target.value))))}
                                    className="w-16 text-center border-0 bg-transparent text-white focus-visible:ring-0 rounded-none hide-number-spinners"
                                />
                                <span className="text-xs text-gray-500 font-medium px-3 bg-white/5 h-full flex items-center border-l border-white/10">min</span>
                            </div>
                            
                            <div className="ml-auto bg-primary/10 text-primary px-3 py-1 rounded-md text-xs font-semibold border border-primary/20">
                                {expiryHours * 60 + expiryMinutes} total min
                            </div>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <p className="text-sm font-medium">Recipient emails (optional)</p>
                        <Textarea
                            value={recipientInput}
                            onChange={(event) => setRecipientInput(event.target.value)}
                            placeholder="alice@example.com, bob@example.com"
                            className="min-h-[96px]"
                        />
                        <p className="text-xs text-muted-foreground">
                            Separate multiple emails with commas, spaces, or new lines.
                        </p>
                    </div>

                    <Button className="w-full" disabled={creating || loading || selectedCount === 0} onClick={handleCreateSession}>
                        {creating ? (
                            <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Creating temporary share...
                            </>
                        ) : (
                            <>
                                <Mail className="mr-2 h-4 w-4" />
                                Generate Temporary Link and Key
                            </>
                        )}
                    </Button>

                    {error && (
                        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                            <AlertCircle className="h-4 w-4 shrink-0" />
                            {error}
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
