
import { useCallback, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useWalletAccount } from "@/hooks/useWalletAccount";
import { useWalletSignMessage } from "@/hooks/useWalletSignMessage";
import {
  Upload, Loader2, AlertCircle, CheckCircle2, X,
  FilePlus2, FileText, Trash2, Play,
} from "lucide-react";
import { toast } from "sonner";
import { certificatesApi } from "@/api/certificates";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { issuePreparedCertificatesWithWallet } from "@/lib/certificateChain";
import { isSupportedCertificateFile } from "@/features/certificates/services/certificateExtractionService";
import { prepareEncryptedCertificate } from "@/features/certificates/services/certificateUploadService";
import { API_BASE_URL } from "@/lib/apiConfig";
import { getAuthTokenFromStorage } from "@/services/sessionStorage";
import { useAuthStore } from "@/store/auth-store";

// ✅ FIX: added description field so it flows through from the request
interface RequestState {
  request_id?: string;
  requester_email?: string;
  requester_fullname?: string;
  description?: string;
}

type FileStatus = "pending" | "encrypting" | "ipfs-storing" | "extracting" | "issuing" | "done" | "error";

interface FileEntry {
  id: string;
  file: File;
  status: FileStatus;
  error?: string;
  certificateId?: string;
  txHash?: string;
  shareToken?: string;
}

const STATUS_LABEL: Record<FileStatus, string> = {
  pending: "Pending", encrypting: "Encrypting…", "ipfs-storing": "Storing on IPFS…",
  extracting: "Extracting…", issuing: "Issuing on-chain…", done: "Done", error: "Error",
};

const STATUS_COLOR: Record<FileStatus, string> = {
  pending: "text-muted-foreground bg-muted/40 border-border",
  encrypting: "text-purple-400 bg-purple-500/10 border-purple-500/30",
  "ipfs-storing": "text-amber-400 bg-amber-500/10 border-amber-500/30",
  extracting: "text-blue-400 bg-blue-500/10 border-blue-500/30",
  issuing: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
  done: "text-green-400 bg-green-500/10 border-green-500/30",
  error: "text-red-400 bg-red-500/10 border-red-500/30",
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ✅ Save certificate record — only called once, from processSingle
// The backend uploadEncryptedAsset must NOT also write to certificates table
async function saveCertificateRecord(assetId: string | null, metadata: Record<string, unknown>): Promise<void> {
  const token = getAuthTokenFromStorage();
  if (!token) {
    console.warn("saveCertificateRecord: no auth token, skipping");
    return;
  }
  const cleanMetadata = JSON.parse(JSON.stringify(metadata)) as Record<string, unknown>;
  const body: Record<string, unknown> = { metadata: cleanMetadata };
  if (assetId) body.asset_id = assetId;
  try {
    const res = await fetch(`${API_BASE_URL}/certificates/record`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text();
      console.warn(`saveCertificateRecord failed (${res.status}):`, text);
    }
  } catch (e) {
    console.warn("saveCertificateRecord network error (non-fatal):", e);
  }
}

async function markRequestApproved(requestId: string) {
  const token = getAuthTokenFromStorage();
  try {
    await fetch(`${API_BASE_URL}/requests/${requestId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ status: "APPROVED" }),
    });
  } catch { /* non-fatal */ }
}

export default function IssuerUploadCertificatePage() {
  const navigate = useNavigate();
  const { state: locationState } = useLocation();
  const requestState = (locationState ?? {}) as RequestState;
  const { address } = useWalletAccount();
  const { signMessageAsync } = useWalletSignMessage();
  const user = useAuthStore((state) => state.user);

  const [queue, setQueue] = useState<FileEntry[]>([]);
  const [processing, setProcessing] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const hasPending = queue.some((e) => e.status === "pending");
  const allSettled = queue.length > 0 && queue.every((e) => e.status === "done" || e.status === "error");
  const doneCount = queue.filter((e) => e.status === "done").length;
  const errorCount = queue.filter((e) => e.status === "error").length;

  const addFiles = useCallback((files: FileList | File[]) => {
    const accepted: FileEntry[] = [];
    const rejected: string[] = [];
    Array.from(files).forEach((f) => {
      if (isSupportedCertificateFile(f)) {
        accepted.push({ id: crypto.randomUUID(), file: f, status: "pending" });
      } else { rejected.push(f.name); }
    });
    if (rejected.length > 0) toast.error(`Skipped: ${rejected.join(", ")}`);
    if (accepted.length > 0) setQueue((prev) => [...prev, ...accepted]);
  }, []);

  const removeEntry = (id: string) => setQueue((prev) => prev.filter((e) => e.id !== id));
  const clearCompleted = () => setQueue((prev) => prev.filter((e) => e.status !== "done" && e.status !== "error"));

  const setEntryStatus = (id: string, update: Partial<Omit<FileEntry, "id" | "file">>) =>
    setQueue((prev) => prev.map((e) => (e.id === id ? { ...e, ...update } : e)));

  const processSingle = async (entry: FileEntry): Promise<void> => {
    if (!address) return;

    // Look up holder's wallet address by their email
    let targetWallet = address; // fallback to issuer
    if (requestState.requester_email) {
      try {
        const token = getAuthTokenFromStorage();
        const res = await fetch(
          `${API_BASE_URL}/requests/holder-wallet?email=${encodeURIComponent(requestState.requester_email)}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (res.ok) {
          const data = await res.json();
          if (data.wallet_address) targetWallet = data.wallet_address;
        }
      } catch { /* fallback to issuer wallet */ }
    }

    try {
      setEntryStatus(entry.id, { status: "encrypting" });
      const prepared = await prepareEncryptedCertificate({ file: entry.file, address, signMessageAsync });

      setEntryStatus(entry.id, { status: "ipfs-storing" });
      const ipfsRes = await certificatesApi.uploadEncryptedAsset(prepared.encryptedBlob, {
        title: entry.file.name,
        type: entry.file.type,
        content_hash: prepared.commitmentHash,
        wallet_address: targetWallet,
        wrapped_key: prepared.wrappedKey,
        ...(requestState.requester_email ? { recipient_email: requestState.requester_email } : {}),
      });
const titleClean = entry.file.name.replace(/\.[^/.]+$/, "");
      setEntryStatus(entry.id, { status: "extracting" });
const extractResult = await certificatesApi.extractCertificateText(entry.file).catch(() => null);
console.log('[extract result]', extractResult?.extracted, extractResult?.metadata);
const extractedDescription = extractResult?.extracted?.description || 
                             extractResult?.metadata?.description || 
                             requestState.description || 
                             titleClean;

      setEntryStatus(entry.id, { status: "issuing" });
      await certificatesApi.registerCommitment(prepared.commitmentHash);

      const issuance = await issuePreparedCertificatesWithWallet([{
        row_index: 0, row_number: 1,
        metadata: { commitment_hash: prepared.commitmentHash },
      }]);

      const firstIssued = issuance.issued[0];
      if (!firstIssued) throw new Error(issuance.failed[0]?.error || "Failed to issue on-chain");

      if (ipfsRes.asset?.asset_id) {
        await certificatesApi.bindCertificateToAsset(ipfsRes.asset.asset_id, firstIssued.certificateId)
          .catch((e) => console.warn("bind failed:", e));
      }

      // ✅ FIX: single saveCertificateRecord call with full metadata matching create flow format
      // includes description from the original certificate request
      //const titleClean = entry.file.name.replace(/\.[^/.]+$/, "");
      await saveCertificateRecord(ipfsRes.asset?.asset_id ?? null, {
        date: new Date().toISOString(),
        title: titleClean,
        recipient: requestState.requester_fullname ?? null,
        // ✅ FIX: use the request's description so it's never null/missing
        description: extractedDescription,
        issuer: user?.full_name || user?.email || address, 
        issuerWallet: address,
        holderWallet: targetWallet,
        commitmentHash: prepared.commitmentHash,
        certificateId: firstIssued.certificateId,
        txHash: firstIssued.txHash,
        shareToken: ipfsRes.asset?.share_token ?? null,
        request_id: requestState.request_id ?? null,
        recipient_email: requestState.requester_email ?? null,
        recipient_fullname: requestState.requester_fullname ?? null,
        fileName: entry.file.name,
        fileType: entry.file.type,
        fileSize: entry.file.size,
      });

      if (requestState.request_id) {
  await markRequestApproved(requestState.request_id);
}

// ✅ Trigger AI summary regeneration for recipient (fire and forget)
if (requestState.requester_email) {
  fetch(`${API_BASE_URL}/ai/summary/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: requestState.requester_email }),
  }).catch(() => null);
}

setEntryStatus(entry.id, {
  status: "done",
  certificateId: firstIssued.certificateId,
  txHash: firstIssued.txHash,
  shareToken: ipfsRes.asset.share_token ?? undefined,
});
    } catch (err) {
      setEntryStatus(entry.id, { status: "error", error: err instanceof Error ? err.message : "Unknown error" });
    }
  };

  const handleProcessAll = async () => {
    if (!address || processing) return;
    setProcessing(true);
    for (const entry of queue.filter((e) => e.status === "pending")) {
      await processSingle(entry);
    }
    setProcessing(false);
    setQueue((prev) => {
      const s = prev.filter((e) => e.status === "done").length;
      const f = prev.filter((e) => e.status === "error").length;
      toast.success(`Done: ${s} issued, ${f} failed`);
      return prev;
    });
  };

  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); setDragActive(true); };
  const handleDragLeave = (e: React.DragEvent) => { e.preventDefault(); setDragActive(false); };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault(); setDragActive(false);
    if (e.dataTransfer.files.length > 0) addFiles(e.dataTransfer.files);
  };
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) { addFiles(e.target.files); e.target.value = ""; }
  };

  if (!address) {
    return (
      <section className="relative min-h-screen py-20 overflow-hidden bg-background">
        <div className="container relative mx-auto px-4 z-10">
          <Card variant="glass" className="mx-auto max-w-2xl p-8 border-white/10">
            <div className="mb-4 flex items-center gap-2 text-warning">
              <AlertCircle size={20} />
              <span className="font-medium text-lg">Wallet Connection Required</span>
            </div>
            <Button variant="outline" onClick={() => navigate("/dashboard")}>Back to Dashboard</Button>
          </Card>
        </div>
      </section>
    );
  }

  return (
    <section className="min-h-screen bg-gradient-mesh py-20">
      <div className="container relative mx-auto px-4">
        <div className="mx-auto max-w-3xl space-y-5">

          {/* Request context banner */}
          {requestState.requester_fullname && (
            <div className="rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
              <p className="font-medium text-primary">Issuing for: {requestState.requester_fullname}</p>
              {requestState.requester_email && (
                <p className="text-xs text-muted-foreground mt-0.5">{requestState.requester_email}</p>
              )}
              {/* ✅ Show the request description so issuer can confirm context */}
              {requestState.description && (
                <p className="text-xs text-muted-foreground mt-0.5 italic">"{requestState.description}"</p>
              )}
            </div>
          )}

          <Card className="border-white/10 bg-white/5">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Upload size={22} /> Upload Certificates
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Encrypt, store on IPFS, and anchor on-chain.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div
                onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop}
                onClick={() => !processing && fileInputRef.current?.click()}
                className={[
                  "flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed py-10 text-center transition-all duration-200",
                  dragActive ? "border-primary bg-primary/10 scale-[1.01]" : "border-white/20 hover:border-primary/50 hover:bg-white/5",
                  processing ? "pointer-events-none opacity-50" : "",
                ].join(" ")}
              >
                <input ref={fileInputRef} type="file" multiple accept=".pdf,.png,.jpg,.jpeg"
                  className="hidden" onChange={handleInputChange} disabled={processing} />
                <div className="flex h-14 w-14 items-center justify-center rounded-full border border-white/10 bg-white/5 text-primary">
                  <FilePlus2 size={28} />
                </div>
                <div>
                  <p className="font-semibold text-white">{dragActive ? "Drop files here" : "Drag & drop or click to select"}</p>
                  <p className="mt-1 text-xs text-muted-foreground">PDF, PNG, JPG — multiple files supported</p>
                </div>
              </div>

              {queue.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-muted-foreground">{queue.length} file{queue.length !== 1 ? "s" : ""} queued</p>
                    {allSettled && <button onClick={clearCompleted} className="text-xs text-muted-foreground hover:text-foreground">Clear all</button>}
                  </div>
                  <div className="max-h-72 overflow-y-auto space-y-1.5">
                    {queue.map((entry) => {
                      const busy = !["pending", "done", "error"].includes(entry.status);
                      return (
                        <div key={entry.id} className="flex items-center gap-3 rounded-lg border border-white/8 bg-white/4 px-3 py-2.5">
                          <div className="shrink-0 text-muted-foreground"><FileText size={16} /></div>
                          <div className="flex-1 min-w-0">
                            <p className="truncate text-sm font-medium text-white">{entry.file.name}</p>
                            {entry.error ? <p className="truncate text-xs text-red-400">{entry.error}</p> : <p className="text-xs text-muted-foreground">{formatBytes(entry.file.size)}</p>}
                          </div>
                          <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium flex items-center gap-1 ${STATUS_COLOR[entry.status]}`}>
                            {busy && <Loader2 size={10} className="animate-spin" />}
                            {entry.status === "done" && <CheckCircle2 size={10} />}
                            {entry.status === "error" && <AlertCircle size={10} />}
                            {STATUS_LABEL[entry.status]}
                          </span>
                          {!processing && entry.status === "pending" && (
                            <button onClick={() => removeEntry(entry.id)} className="shrink-0 text-muted-foreground hover:text-red-400"><X size={14} /></button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {allSettled && (
                <div className={`flex items-center gap-2.5 rounded-lg border px-4 py-3 text-sm ${errorCount === 0 ? "border-green-500/30 bg-green-500/8 text-green-300" : "border-amber-500/30 bg-amber-500/8 text-amber-300"}`}>
                  {errorCount === 0 ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                  <span><strong>{doneCount}</strong> issued{errorCount > 0 && <>, <strong>{errorCount}</strong> failed</>}.</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {!processing && (
                  <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} className="gap-1.5">
                    <FilePlus2 size={14} />{queue.length === 0 ? "Select Files" : "Add More"}
                  </Button>
                )}
                {hasPending && !processing && (
                  <Button size="sm" className="gap-1.5" onClick={() => { void handleProcessAll(); }}>
                    <Play size={14} />Encrypt & Issue All ({queue.filter((e) => e.status === "pending").length})
                  </Button>
                )}
                {processing && <Button size="sm" disabled className="gap-1.5"><Loader2 size={14} className="animate-spin" />Processing…</Button>}
                {!processing && queue.some((e) => e.status === "pending") && (
                  <button onClick={() => setQueue((prev) => prev.filter((e) => e.status !== "pending"))} className="ml-auto flex items-center gap-1 text-xs text-muted-foreground hover:text-red-400">
                    <Trash2 size={12} />Remove pending
                  </button>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-between">
            <Button variant="ghost" onClick={() => navigate("/issuer/certificate-requests")}>
              ← Back to Requests
            </Button>
            {allSettled && doneCount > 0 && (
              <Button onClick={() => navigate("/dashboard")}>Back to Dashboard</Button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}



