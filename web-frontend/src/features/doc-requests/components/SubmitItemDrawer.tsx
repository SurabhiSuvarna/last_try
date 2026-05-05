import { useState, useEffect, useRef } from 'react';
import { X, Share2, Upload, CheckCircle, Loader2, Search, FileText, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { docRequestApi, DocRequestInvite, DocRequestItemStatus } from '@/services/docRequest.api';
import { useWalletAccount } from '@/hooks/useWalletAccount';
import { useWalletSignMessage } from '@/hooks/useWalletSignMessage';
import { certificatesApi } from '@/api/certificates';
import { prepareEncryptedCertificate } from '@/features/certificates/services/certificateUploadService';

interface VaultAsset {
    asset_id: string;
    title: string;
    created_at: string;
    type: string | null;
}

interface Props {
    invite: DocRequestInvite;
    item: DocRequestItemStatus;
    onClose: () => void;
    onSubmitted: () => void;
}

type Tab = 'share' | 'upload' | 'note';

type UploadPhase =
    | 'idle'
    | 'encrypting'
    | 'storing'
    | 'submitting'
    | 'done'
    | 'error';

const phaseLabel: Record<UploadPhase, string> = {
    idle: '',
    encrypting: 'Encrypting file with AES-256-GCM…',
    storing: 'Storing encrypted file on IPFS…',
    submitting: 'Submitting to request…',
    done: 'Submitted!',
    error: 'Upload failed',
};

function toErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Unknown error';
}

export function SubmitItemDrawer({ invite, item, onClose, onSubmitted }: Props) {
    const [tab, setTab] = useState<Tab>('share');

    // ── Vault (share) tab state ────────────────────────────────────────────────
    const [assets, setAssets] = useState<VaultAsset[]>([]);
    const [filteredAssets, setFilteredAssets] = useState<VaultAsset[]>([]);
    const [search, setSearch] = useState('');
    const [selectedAsset, setSelectedAsset] = useState<string | null>(item.asset_id);
    const [loadingAssets, setLoadingAssets] = useState(true);

    // ── Upload tab state ────────────────────────────────────────────────────────
    const [uploadFile, setUploadFile] = useState<File | null>(null);
    const [uploadPhase, setUploadPhase] = useState<UploadPhase>('idle');
    const [uploadError, setUploadError] = useState<string | null>(null);
    const [dragActive, setDragActive] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // ── Note tab state ─────────────────────────────────────────────────────────
    const [uploadNote, setUploadNote] = useState(item.upload_note ?? '');

    // ── Common ─────────────────────────────────────────────────────────────
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const { address } = useWalletAccount();
    const { signMessageAsync } = useWalletSignMessage();

    // Load vault assets
    useEffect(() => {
        let active = true;

        if (!address) {
            setAssets([]);
            setFilteredAssets([]);
            setLoadingAssets(false);
            return () => {
                active = false;
            };
        }

        setLoadingAssets(true);
        certificatesApi
            .fetchMyCertificates(address)
            .then((data) => {
                if (!active) {
                    return;
                }

                setAssets(data);
                const match = data.find(
                    (a) =>
                        a.title.toLowerCase().includes(item.doc_type.toLowerCase()) ||
                        item.doc_type.toLowerCase().includes(a.title.toLowerCase()),
                );
                if (match && !item.asset_id) setSelectedAsset(match.asset_id);
                setFilteredAssets(data);
            })
            .catch(() => {
                if (!active) {
                    return;
                }
                setAssets([]);
                setFilteredAssets([]);
            })
            .finally(() => {
                if (active) {
                    setLoadingAssets(false);
                }
            });

        return () => {
            active = false;
        };
    }, [address, item.doc_type, item.asset_id]);

    useEffect(() => {
        const q = search.toLowerCase();
        setFilteredAssets(
            q ? assets.filter((a) => a.title.toLowerCase().includes(q) || (a.type ?? '').toLowerCase().includes(q)) : assets,
        );
    }, [search, assets]);

    // ── File upload helpers ────────────────────────────────────────────────────
    function onFileDrop(e: React.DragEvent) {
        e.preventDefault();
        setDragActive(false);
        const f = e.dataTransfer.files[0];
        if (f) { setUploadFile(f); setUploadError(null); }
    }

    function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
        const f = e.target.files?.[0];
        if (f) { setUploadFile(f); setUploadError(null); }
    }

    async function handleUploadAndSubmit() {
        if (!uploadFile || !address) return;
        setUploadPhase('encrypting');
        setUploadError(null);
        try {
            const prepared = await prepareEncryptedCertificate({ file: uploadFile, address, signMessageAsync });

            setUploadPhase('storing');
            const ipfsRes = await certificatesApi.uploadEncryptedAsset(prepared.encryptedBlob, {
                title: `${item.doc_type} — ${uploadFile.name}`,
                type: uploadFile.type,
                content_hash: prepared.commitmentHash,
                wallet_address: address,
                wrapped_key: prepared.wrappedKey,
            });
            const newAssetId: string = ipfsRes.asset.asset_id;

            setUploadPhase('submitting');
            await docRequestApi.submitDocument(invite.invite_id, {
                item_id: item.item_id,
                asset_id: newAssetId,
            });
            setUploadPhase('done');
            setTimeout(onSubmitted, 800);
        } catch (err: unknown) {
            setUploadPhase('error');
            setUploadError(toErrorMessage(err));
        }
    }

    // ── Share from vault submit ────────────────────────────────────────────────
    async function handleShareSubmit() {
        if (!selectedAsset) return;
        setSubmitting(true);
        setSubmitError(null);
        try {
            await docRequestApi.submitDocument(invite.invite_id, {
                item_id: item.item_id,
                asset_id: selectedAsset,
            });
            onSubmitted();
        } catch (e: unknown) {
            setSubmitError(toErrorMessage(e));
        } finally {
            setSubmitting(false);
        }
    }

    // ── Note submit ────────────────────────────────────────────────────────────
    async function handleNoteSubmit() {
        if (uploadNote.trim().length < 4) return;
        setSubmitting(true);
        setSubmitError(null);
        try {
            await docRequestApi.submitDocument(invite.invite_id, {
                item_id: item.item_id,
                upload_note: uploadNote.trim(),
            });
            onSubmitted();
        } catch (e: unknown) {
            setSubmitError(toErrorMessage(e));
        } finally {
            setSubmitting(false);
        }
    }

    const isBusy = submitting || (uploadPhase !== 'idle' && uploadPhase !== 'done' && uploadPhase !== 'error');

    return (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center">
            <Card className="m-4 w-full max-w-lg animate-in fade-in slide-in-from-bottom-4 duration-300">
                <CardHeader className="flex flex-row items-start justify-between pb-3">
                    <div>
                        <CardTitle className="text-base">Submit: {item.doc_type}</CardTitle>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            For request: <span className="font-medium text-foreground">{invite.template_name}</span>
                        </p>
                    </div>
                    <Button variant="ghost" size="icon" onClick={onClose} className="-mt-1 shrink-0" disabled={isBusy}>
                        <X className="h-4 w-4" />
                    </Button>
                </CardHeader>

                <CardContent className="space-y-4">
                    {/* ── 3-tab switcher ──────────────────────────────────────── */}
                    <div className="flex rounded-lg border bg-muted/30 p-1 gap-0.5">
                        {([
                            { key: 'share', icon: Share2, label: 'From Vault' },
                            { key: 'upload', icon: Upload, label: 'Upload File' },
                            { key: 'note', icon: FileText, label: 'Add Note' },
                        ] as const).map(({ key, icon: Icon, label }) => (
                            <button
                                key={key}
                                onClick={() => setTab(key)}
                                className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors ${tab === key ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                            >
                                <Icon className="h-3.5 w-3.5" />{label}
                            </button>
                        ))}
                    </div>

                    {/* ── Tab: Share from vault ──────────────────────────────── */}
                    {tab === 'share' && (
                        <div className="space-y-3">
                            <p className="text-sm text-muted-foreground">Pick an existing document from your vault:</p>
                            {!address && (
                                <div className="flex items-center gap-2 rounded-lg border border-yellow-500/30 bg-yellow-500/5 px-3 py-2.5 text-sm text-yellow-700">
                                    <AlertCircle className="h-4 w-4 shrink-0" />
                                    Connect your wallet to load vault documents.
                                </div>
                            )}
                            {assets.length > 3 && (
                                <div className="relative">
                                    <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                                    <input
                                        type="text"
                                        placeholder="Search your vault..."
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        className="h-8 w-full rounded-md border border-border bg-background pl-8 pr-3 text-sm outline-none focus:ring-1 focus:ring-primary"
                                    />
                                </div>
                            )}
                            {loadingAssets && (
                                <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading your vault…
                                </div>
                            )}
                            {!loadingAssets && !filteredAssets.length && (
                                <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
                                    {assets.length === 0 ? 'No documents in your vault yet.' : 'No matches.'}
                                </p>
                            )}
                            <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                                {filteredAssets.map((a) => {
                                    const isMatch =
                                        a.title.toLowerCase().includes(item.doc_type.toLowerCase()) ||
                                        item.doc_type.toLowerCase().includes(a.title.toLowerCase());
                                    return (
                                        <button
                                            key={a.asset_id}
                                            onClick={() => setSelectedAsset(a.asset_id)}
                                            className={`flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-left text-sm transition-colors ${selectedAsset === a.asset_id ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/40 hover:bg-muted/30'}`}
                                        >
                                            <div className="flex items-center gap-2 min-w-0">
                                                <span className="truncate font-medium">{a.title}</span>
                                                {isMatch && (
                                                    <Badge variant="outline" className="shrink-0 bg-green-500/10 text-green-600 border-green-500/30 text-[10px] py-0">match</Badge>
                                                )}
                                            </div>
                                            <div className="ml-2 flex shrink-0 items-center gap-2">
                                                {a.type && <Badge variant="outline" className="text-xs">{a.type}</Badge>}
                                                {selectedAsset === a.asset_id && <CheckCircle className="h-4 w-4 text-primary" />}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                            {submitError && tab === 'share' && (
                                <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                                    <AlertCircle className="h-4 w-4 shrink-0" />
                                    {submitError}
                                </div>
                            )}
                            <Button className="w-full" disabled={!selectedAsset || submitting} onClick={handleShareSubmit}>
                                {submitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Submitting…</> : <><CheckCircle className="mr-2 h-4 w-4" />Share from Vault</>}
                            </Button>
                        </div>
                    )}

                    {/* ── Tab: Upload File ───────────────────────────────────── */}
                    {tab === 'upload' && (
                        <div className="space-y-3">
                            {!address ? (
                                <div className="flex items-center gap-2 rounded-lg border border-yellow-500/30 bg-yellow-500/5 px-3 py-2.5 text-sm text-yellow-700">
                                    <AlertCircle className="h-4 w-4 shrink-0" />
                                    Connect your wallet to upload files securely.
                                </div>
                            ) : (
                                <>
                                    {/* Drop zone */}
                                    <div
                                        onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
                                        onDragLeave={() => setDragActive(false)}
                                        onDrop={onFileDrop}
                                        onClick={() => !isBusy && fileInputRef.current?.click()}
                                        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 py-6 text-center transition-colors ${dragActive ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/40 hover:bg-muted/20'} ${isBusy ? 'pointer-events-none opacity-60' : ''}`}
                                    >
                                        <input
                                            ref={fileInputRef}
                                            type="file"
                                            accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                                            className="hidden"
                                            onChange={onFileChange}
                                            disabled={isBusy}
                                        />
                                        <Upload className="h-8 w-8 text-muted-foreground" />
                                        {uploadFile ? (
                                            <div>
                                                <p className="text-sm font-medium">{uploadFile.name}</p>
                                                <p className="text-xs text-muted-foreground">{(uploadFile.size / 1024).toFixed(0)} KB · click to change</p>
                                            </div>
                                        ) : (
                                            <div>
                                                <p className="text-sm font-medium">{dragActive ? 'Drop it here' : 'Drag & drop or click to select'}</p>
                                                <p className="text-xs text-muted-foreground">PDF, PNG, JPG, DOC up to 25 MB</p>
                                            </div>
                                        )}
                                    </div>

                                    {/* Progress / status */}
                                    {uploadPhase !== 'idle' && (
                                        <div className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-sm ${uploadPhase === 'error' ? 'border-destructive/30 bg-destructive/5 text-destructive' : uploadPhase === 'done' ? 'border-green-500/30 bg-green-500/5 text-green-700' : 'border-primary/30 bg-primary/5 text-primary'}`}>
                                            {uploadPhase === 'error' ? (
                                                <AlertCircle className="h-4 w-4 shrink-0" />
                                            ) : uploadPhase === 'done' ? (
                                                <CheckCircle className="h-4 w-4 shrink-0" />
                                            ) : (
                                                <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                                            )}
                                            <span>{uploadError ?? phaseLabel[uploadPhase]}</span>
                                        </div>
                                    )}

                                    <Button
                                        className="w-full"
                                        disabled={!uploadFile || isBusy || uploadPhase === 'done'}
                                        onClick={handleUploadAndSubmit}
                                    >
                                        {isBusy ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Processing…</> : <><Upload className="mr-2 h-4 w-4" />Encrypt &amp; Upload</>}
                                    </Button>
                                </>
                            )}
                        </div>
                    )}

                    {/* ── Tab: Note ─────────────────────────────────────────── */}
                    {tab === 'note' && (
                        <div className="space-y-3">
                            <p className="text-sm text-muted-foreground">
                                Describe the document or paste a reference (e.g. a tracking number or external link):
                            </p>
                            <Textarea
                                placeholder={`e.g. My ${item.doc_type} — Passport No. ABCD1234, issued Jan 2022. Physical copy couriered to your office.`}
                                className="min-h-[110px] resize-none"
                                value={uploadNote}
                                onChange={(e) => setUploadNote(e.target.value)}
                            />
                            {submitError && tab === 'note' && (
                                <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                                    <AlertCircle className="h-4 w-4 shrink-0" />
                                    {submitError}
                                </div>
                            )}
                            <Button
                                className="w-full"
                                disabled={uploadNote.trim().length < 4 || submitting}
                                onClick={handleNoteSubmit}
                            >
                                {submitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Submitting…</> : <><CheckCircle className="mr-2 h-4 w-4" />Submit Note</>}
                            </Button>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
