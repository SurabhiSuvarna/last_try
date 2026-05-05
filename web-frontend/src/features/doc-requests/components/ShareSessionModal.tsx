import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle, Copy, ExternalLink, KeyRound, Link as LinkIcon, Loader2, ShieldCheck, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
    CreatedShareSession,
    DocRequestInvite,
    ShareSessionProofRecord,
    VerifiedInviteAsset,
    docRequestApi,
} from '@/services/docRequest.api';
import { issuePreparedCertificatesWithWallet } from '@/lib/certificateChain';

interface Props {
    invite: DocRequestInvite;
    onClose: () => void;
    onCompleted: () => void;
}

const CHAIN_ID_SEPOLIA = 11155111;

const EXPIRY_OPTIONS = [
    { value: 60, label: '1 hour' },
    { value: 24 * 60, label: '24 hours' },
    { value: 72 * 60, label: '72 hours' },
    { value: 7 * 24 * 60, label: '7 days' },
];

function toErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Unknown error';
}

function itemMatchesAsset(itemDocType: string, assetTitle: string): boolean {
    const doc = itemDocType.toLowerCase();
    const title = assetTitle.toLowerCase();
    return title.includes(doc) || doc.includes(title);
}

export function ShareSessionModal({ invite, onClose, onCompleted }: Props) {
    const [assets, setAssets] = useState<VerifiedInviteAsset[]>([]);
    const [loadingAssets, setLoadingAssets] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [selectedByItemId, setSelectedByItemId] = useState<Record<string, string>>({});
    const [expiresInMinutes, setExpiresInMinutes] = useState<number>(72 * 60);

    const [creating, setCreating] = useState(false);
    const [createdSession, setCreatedSession] = useState<CreatedShareSession | null>(null);

    const [recordingProof, setRecordingProof] = useState(false);
    const [proofRecord, setProofRecord] = useState<ShareSessionProofRecord | null>(null);

    useEffect(() => {
        let active = true;
        setLoadingAssets(true);
        setError(null);

        docRequestApi
            .listVerifiedAssetsForInvite(invite.invite_id)
            .then((rows) => {
                if (!active) {
                    return;
                }
                setAssets(rows);
            })
            .catch((err: unknown) => {
                if (!active) {
                    return;
                }
                setError(toErrorMessage(err));
            })
            .finally(() => {
                if (active) {
                    setLoadingAssets(false);
                }
            });

        return () => {
            active = false;
        };
    }, [invite.invite_id]);

    useEffect(() => {
        if (!assets.length) {
            return;
        }

        const allowedAssetIds = new Set(assets.map((asset) => asset.asset_id));
        setSelectedByItemId((previous) => {
            const next: Record<string, string> = {};

            for (const item of invite.items) {
                const previousSelection = previous[item.item_id];
                if (previousSelection && allowedAssetIds.has(previousSelection)) {
                    next[item.item_id] = previousSelection;
                    continue;
                }

                if (item.asset_id && allowedAssetIds.has(item.asset_id)) {
                    next[item.item_id] = item.asset_id;
                }
            }

            return next;
        });
    }, [assets, invite.items]);

    const selectedCount = useMemo(
        () => Object.values(selectedByItemId).filter(Boolean).length,
        [selectedByItemId],
    );

    function applySmartSuggestions() {
        const suggestions: Record<string, string> = { ...selectedByItemId };

        for (const item of invite.items) {
            if (suggestions[item.item_id]) {
                continue;
            }

            const match = assets.find((asset) => itemMatchesAsset(item.doc_type, asset.title));
            if (match) {
                suggestions[item.item_id] = match.asset_id;
            }
        }

        setSelectedByItemId(suggestions);
    }

    async function handleCopy(value: string) {
        try {
            await navigator.clipboard.writeText(value);
        } catch {
            // Non-fatal. Keep flow uninterrupted.
        }
    }

    async function handleCreateSession() {
        const selections = Object.entries(selectedByItemId)
            .filter(([, assetId]) => !!assetId)
            .map(([item_id, asset_id]) => ({ item_id, asset_id }));

        if (!selections.length) {
            setError('Select at least one verified document to create a share session.');
            return;
        }

        setCreating(true);
        setError(null);

        try {
            const session = await docRequestApi.createShareSession(invite.invite_id, {
                selections,
                expires_in_minutes: expiresInMinutes,
            });
            setCreatedSession(session);
            onCompleted();
        } catch (err: unknown) {
            setError(toErrorMessage(err));
        } finally {
            setCreating(false);
        }
    }

    async function handleRecordProof() {
        if (!createdSession) {
            return;
        }

        setRecordingProof(true);
        setError(null);

        try {
            const issuance = await issuePreparedCertificatesWithWallet([
                {
                    row_index: 0,
                    row_number: 1,
                    metadata: {
                        commitment_hash: createdSession.proof_commitment_hash,
                    },
                },
            ]);

            if (!issuance.issued.length) {
                const reason = issuance.failed[0]?.error ?? 'No blockchain transaction was produced by wallet.';
                throw new Error(reason);
            }

            const first = issuance.issued[0];
            const proof = await docRequestApi.recordShareSessionProof(createdSession.session_id, {
                proof_commitment_hash: createdSession.proof_commitment_hash,
                proof_tx_hash: first.txHash,
                proof_certificate_id: first.certificateId,
                proof_chain_id: CHAIN_ID_SEPOLIA,
            });

            setProofRecord(proof);
        } catch (err: unknown) {
            setError(toErrorMessage(err));
        } finally {
            setRecordingProof(false);
        }
    }

    return (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center">
            <Card className="m-4 w-full max-w-3xl animate-in fade-in slide-in-from-bottom-4 duration-300">
                <CardHeader className="flex flex-row items-start justify-between pb-3">
                    <div>
                        <CardTitle className="text-base">Create Share Session</CardTitle>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Select verified documents and generate a temporary secure link/key for {invite.template_name}.
                        </p>
                    </div>
                    <Button variant="ghost" size="icon" onClick={onClose} disabled={creating || recordingProof}>
                        <X className="h-4 w-4" />
                    </Button>
                </CardHeader>

                <CardContent className="space-y-4">
                    {createdSession ? (
                        <div className="space-y-4">
                            <div className="rounded-lg border border-green-500/30 bg-green-500/5 px-3 py-2.5 text-sm text-green-700">
                                <div className="flex items-center gap-2 font-medium">
                                    <CheckCircle className="h-4 w-4" />
                                    Share session created successfully.
                                </div>
                                <p className="mt-1 text-xs text-green-700/90">
                                    Expires {new Date(createdSession.expires_at).toLocaleString()}.
                                </p>
                            </div>

                            <div className="grid gap-3 sm:grid-cols-2">
                                <div className="rounded-lg border p-3">
                                    <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Access Link</p>
                                    <p className="break-all text-sm">{createdSession.access_link}</p>
                                    <div className="mt-2 flex gap-2">
                                        <Button size="sm" variant="outline" onClick={() => handleCopy(createdSession.access_link)}>
                                            <Copy className="mr-1.5 h-3.5 w-3.5" />Copy link
                                        </Button>
                                        <Button size="sm" variant="outline" asChild>
                                            <a href={createdSession.access_link} target="_blank" rel="noreferrer">
                                                <ExternalLink className="mr-1.5 h-3.5 w-3.5" />Open
                                            </a>
                                        </Button>
                                    </div>
                                </div>

                                <div className="rounded-lg border p-3">
                                    <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Access Key</p>
                                    <p className="font-mono text-sm">{createdSession.access_key}</p>
                                    <Button size="sm" variant="outline" className="mt-2" onClick={() => handleCopy(createdSession.access_key)}>
                                        <KeyRound className="mr-1.5 h-3.5 w-3.5" />Copy key
                                    </Button>
                                </div>
                            </div>

                            <div className="rounded-lg border p-3">
                                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Blockchain Proof Commitment</p>
                                <p className="mt-1 break-all font-mono text-xs">{createdSession.proof_commitment_hash}</p>

                                {proofRecord ? (
                                    <div className="mt-3 rounded-md border border-green-500/30 bg-green-500/5 px-3 py-2 text-xs text-green-700">
                                        <p className="font-medium">Proof recorded on-chain</p>
                                        <p className="mt-1 break-all">Tx: {proofRecord.proof_tx_hash}</p>
                                        {proofRecord.proof_certificate_id && (
                                            <p className="mt-1">Certificate ID: {proofRecord.proof_certificate_id}</p>
                                        )}
                                    </div>
                                ) : (
                                    <Button className="mt-3" disabled={recordingProof} onClick={handleRecordProof}>
                                        {recordingProof ? (
                                            <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Recording proof...</>
                                        ) : (
                                            <><ShieldCheck className="mr-2 h-4 w-4" />Store Proof On-Chain</>
                                        )}
                                    </Button>
                                )}
                            </div>
                        </div>
                    ) : (
                        <>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="text-sm text-muted-foreground">
                                    {selectedCount} of {invite.items.length} request item{invite.items.length !== 1 ? 's' : ''} mapped.
                                </div>
                                <div className="flex gap-2">
                                    <Button size="sm" variant="outline" onClick={applySmartSuggestions} disabled={loadingAssets || !assets.length}>
                                        Auto-match
                                    </Button>
                                    <div className="flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs">
                                        <LinkIcon className="h-3.5 w-3.5 text-muted-foreground" />
                                        <span className="text-muted-foreground">Expires in</span>
                                        <select
                                            className="bg-transparent text-foreground outline-none"
                                            value={expiresInMinutes}
                                            onChange={(event) => setExpiresInMinutes(Number(event.target.value))}
                                        >
                                            {EXPIRY_OPTIONS.map((opt) => (
                                                <option key={opt.value} value={opt.value}>
                                                    {opt.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {loadingAssets && (
                                <div className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm text-muted-foreground">
                                    <Loader2 className="h-4 w-4 animate-spin" /> Loading verified documents...
                                </div>
                            )}

                            {!loadingAssets && !assets.length && (
                                <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                                    No verified documents found in your vault.
                                </div>
                            )}

                            {!loadingAssets && !!assets.length && (
                                <div className="max-h-[380px] overflow-auto rounded-lg border">
                                    <table className="w-full text-sm">
                                        <thead className="sticky top-0 bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                                            <tr>
                                                <th className="px-3 py-2 text-left">Requested Document</th>
                                                <th className="px-3 py-2 text-left">Verified Asset</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {invite.items.map((item) => {
                                                const selectedAssetId = selectedByItemId[item.item_id] ?? '';
                                                return (
                                                    <tr key={item.item_id} className="border-t">
                                                        <td className="px-3 py-2">
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-medium">{item.doc_type}</span>
                                                                {item.submitted && <Badge variant="outline">already submitted</Badge>}
                                                            </div>
                                                        </td>
                                                        <td className="px-3 py-2">
                                                            <select
                                                                className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                                                                value={selectedAssetId}
                                                                onChange={(event) => {
                                                                    const nextAssetId = event.target.value;
                                                                    setSelectedByItemId((previous) => ({
                                                                        ...previous,
                                                                        [item.item_id]: nextAssetId,
                                                                    }));
                                                                }}
                                                            >
                                                                <option value="">Select verified document</option>
                                                                {assets.map((asset) => {
                                                                    const suggested = asset.suggested || itemMatchesAsset(item.doc_type, asset.title);
                                                                    return (
                                                                        <option key={asset.asset_id} value={asset.asset_id}>
                                                                            {asset.title}{suggested ? ' (suggested)' : ''}
                                                                        </option>
                                                                    );
                                                                })}
                                                            </select>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                            <Button
                                className="w-full"
                                disabled={creating || loadingAssets || !assets.length || selectedCount === 0}
                                onClick={handleCreateSession}
                            >
                                {creating
                                    ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Creating session...</>
                                    : <><ShieldCheck className="mr-2 h-4 w-4" />Create Temporary Share Session</>}
                            </Button>
                        </>
                    )}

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
