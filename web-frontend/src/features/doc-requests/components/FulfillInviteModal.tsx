import { useState, useEffect } from 'react';
import { X, Share2, Upload, CheckCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { docRequestApi, DocRequestInvite } from '@/services/docRequest.api';
import { useWalletAccount } from '@/hooks/useWalletAccount';
import { certificatesApi } from '@/api/certificates';

interface Certificate {
    asset_id: string;
    title: string;
    created_at: string;
    type: string | null;
}

interface Props {
    invite: DocRequestInvite;
    onClose: () => void;
    onFulfilled: () => void;
}

function toErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Unknown error';
}

export function FulfillInviteModal({ invite, onClose, onFulfilled }: Props) {
    const [tab, setTab] = useState<'share' | 'upload'>('share');
    const [assets, setAssets] = useState<Certificate[]>([]);
    const [selectedAsset, setSelectedAsset] = useState<string | null>(null);
    const [uploadNote, setUploadNote] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [loadingAssets, setLoadingAssets] = useState(true);
    const { address } = useWalletAccount();

    useEffect(() => {
        if (!address) {
            setAssets([]);
            setLoadingAssets(false);
            return;
        }
        setLoadingAssets(true);
        certificatesApi
            .fetchMyCertificates(address)
            .then(setAssets)
            .catch(() => setAssets([]))
            .finally(() => setLoadingAssets(false));
    }, [address]);

    async function handleSubmit() {
        setSubmitting(true);
        try {
            await docRequestApi.fulfillInvite(invite.invite_id, {
                asset_id: tab === 'share' ? (selectedAsset ?? undefined) : undefined,
                upload_note: tab === 'upload' ? uploadNote.trim() : undefined,
            });
            onFulfilled();
        } catch (e: unknown) {
            alert('Failed to fulfill: ' + toErrorMessage(e));
        } finally {
            setSubmitting(false);
        }
    }

    const canSubmit =
        (tab === 'share' && !!selectedAsset) || (tab === 'upload' && uploadNote.trim().length > 3);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <Card className="w-full max-w-lg">
                <CardHeader className="flex flex-row items-start justify-between pb-2">
                    <div>
                        <CardTitle className="text-base">Fulfill: {invite.template_name}</CardTitle>
                        <p className="mt-1 text-xs text-muted-foreground">
                            Required: {invite.required_docs.join(', ')}
                        </p>
                    </div>
                    <Button variant="ghost" size="icon" onClick={onClose} className="-mt-1">
                        <X className="h-4 w-4" />
                    </Button>
                </CardHeader>

                <CardContent className="space-y-4">
                    {/* Tabs */}
                    <div className="flex rounded-md border p-1 bg-muted/30">
                        <button
                            className={`flex-1 rounded py-1.5 text-sm font-medium transition-colors ${tab === 'share' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                            onClick={() => setTab('share')}
                        >
                            <Share2 className="mr-1.5 inline h-3.5 w-3.5" />
                            Share Existing
                        </button>
                        <button
                            className={`flex-1 rounded py-1.5 text-sm font-medium transition-colors ${tab === 'upload' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                            onClick={() => setTab('upload')}
                        >
                            <Upload className="mr-1.5 inline h-3.5 w-3.5" />
                            Upload New Note
                        </button>
                    </div>

                    {/* Share existing */}
                    {tab === 'share' && (
                        <div className="space-y-2">
                            <p className="text-sm text-muted-foreground">
                                Pick an existing document from your vault to share:
                            </p>
                            {loadingAssets && <p className="text-xs text-muted-foreground">Loading your documents…</p>}
                            {!loadingAssets && !assets.length && (
                                <p className="rounded-md border border-dashed p-3 text-center text-sm text-muted-foreground">
                                    No documents found in your vault.
                                </p>
                            )}
                            <div className="max-h-48 space-y-1.5 overflow-y-auto">
                                {assets.map((a) => (
                                    <button
                                        key={a.asset_id}
                                        onClick={() => setSelectedAsset(a.asset_id)}
                                        className={`flex w-full items-center justify-between rounded-md border px-3 py-2 text-left text-sm transition-colors ${selectedAsset === a.asset_id ? 'border-primary bg-primary/5' : 'hover:border-primary/40'}`}
                                    >
                                        <span className="truncate font-medium">{a.title}</span>
                                        <div className="ml-2 flex flex-shrink-0 items-center gap-2">
                                            {a.type && <Badge variant="outline" className="text-xs">{a.type}</Badge>}
                                            {selectedAsset === a.asset_id && <CheckCircle className="h-4 w-4 text-primary" />}
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Upload note */}
                    {tab === 'upload' && (
                        <div className="space-y-3">
                            <p className="text-sm text-muted-foreground">
                                Describe the document you are providing or paste a reference note:
                            </p>
                            <Textarea
                                placeholder="e.g. My Government ID (Passport No. ABCD1234, issued 2020) is attached via email to hr@acme.com"
                                className="min-h-[120px] resize-none"
                                value={uploadNote}
                                onChange={(e) => setUploadNote(e.target.value)}
                            />
                        </div>
                    )}

                    <Button className="w-full" disabled={!canSubmit || submitting} onClick={handleSubmit}>
                        {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle className="mr-2 h-4 w-4" />}
                        Submit Fulfillment
                    </Button>
                </CardContent>
            </Card>
        </div>
    );
}