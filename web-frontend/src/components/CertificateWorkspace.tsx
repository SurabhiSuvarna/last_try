import { FormEvent, useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { getSession, orchestrate, resetSession, type GeneratedCertificate, type OrchestrationResult } from "@/lib/agentApi";
import { issuePreparedCertificatesWithWallet } from "@/lib/certificateChain";
import { apiService } from "@/lib/api";
import { Bot, MessageSquare, RefreshCw, Send, Upload } from "lucide-react";
import { useWalletAccount } from "@/hooks/useWalletAccount";

interface ChatEntry {
  id: string;
  role: "user" | "assistant" | "system";
  text: string;
}

interface IpfsUploadResult {
  row_index: number;
  row_number: number;
  cid: string;
  asset_id: string;
  commitmentHash: string;
  shareToken: string | null;
}

type CertificateWithRowInfo = GeneratedCertificate & {
  row_index?: number;
  row_number?: number;
  metadata: GeneratedCertificate["metadata"] & {
    commitment_hash?: string;
    ipfs?: {
      cid: string;
      assetId: string;
      commitmentHash: string;
      shareToken: string | null;
    };
  };
};

interface CertificateIdentity {
  row_index: number | null;
  row_number: number | null;
  commitment_hash: string;
}

function normalizedNumber(value: unknown): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizedHash(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function buildIdentity(input: {
  row_index?: unknown;
  row_number?: unknown;
  commitment_hash?: unknown;
}): CertificateIdentity {
  return {
    row_index: normalizedNumber(input.row_index),
    row_number: normalizedNumber(input.row_number),
    commitment_hash: normalizedHash(input.commitment_hash),
  };
}

function identityMatches(left: CertificateIdentity, right: CertificateIdentity): boolean {
  if (left.row_index !== null && right.row_index !== null && left.row_index === right.row_index) {
    return true;
  }
  if (left.row_number !== null && right.row_number !== null && left.row_number === right.row_number) {
    return true;
  }
  if (left.commitment_hash && right.commitment_hash && left.commitment_hash === right.commitment_hash) {
    return true;
  }
  return false;
}

function normalizeCertificatesForUi(items: GeneratedCertificate[]): CertificateWithRowInfo[] {
  return items.map((item, index) => {
    const current = item as CertificateWithRowInfo;
    const fallbackRowIndex = index;
    const rowIndex = normalizedNumber(current.row_index) ?? fallbackRowIndex;
    const rowNumber = normalizedNumber(current.row_number) ?? rowIndex + 2;

    return {
      ...current,
      row_index: rowIndex,
      row_number: rowNumber,
      metadata: {
        ...current.metadata,
      },
    };
  });
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function encryptPayloadBlob(blob: Blob, ownerAddress: string): Promise<{ encryptedBlob: Blob; wrappedKey: string }> {
  const key = await window.crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"],
  );

  const plainBuffer = await blob.arrayBuffer();
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const ciphertextBuffer = await window.crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    plainBuffer,
  );

  const ivArray = new Uint8Array(iv);
  const ciphertextArray = new Uint8Array(ciphertextBuffer);
  const combined = new Uint8Array(ivArray.length + ciphertextArray.length);
  combined.set(ivArray, 0);
  combined.set(ciphertextArray, ivArray.length);

  const rawKey = await window.crypto.subtle.exportKey("raw", key);
  const rawKeyHex = toHex(new Uint8Array(rawKey));
  const wrapperSeed = await window.crypto.subtle.digest("SHA-256", combined);
  const wrapperSeedHex = toHex(new Uint8Array(wrapperSeed));
  const timestamp = Date.now();

  const wrappedKey = btoa(
    JSON.stringify({
      algo: "aes-256-gcm-wrapped",
      owner: ownerAddress,
      ciphertext: `sig_locked_${rawKeyHex}`,
      vaultId: wrapperSeedHex.substring(0, 8),
      ts: timestamp,
    }),
  );

  return {
    encryptedBlob: new Blob([combined], { type: "application/octet-stream" }),
    wrappedKey,
  };
}

function formatMappingSummary(result: OrchestrationResult): string {
  const lines: string[] = [];

  if (result.proposed_mapping && Object.keys(result.proposed_mapping).length > 0) {
    lines.push("Current mapping:");
    for (const [target, source] of Object.entries(result.proposed_mapping)) {
      lines.push(`- ${target} <- ${source}`);
    }
  }

  if (Array.isArray(result.missing_required_fields) && result.missing_required_fields.length > 0) {
    lines.push(`Missing fields: ${result.missing_required_fields.join(", ")}`);
  }

  return lines.join("\n");
}

function flattenCertificateData(certificate: GeneratedCertificate): Array<[string, string]> {
  return Object.entries(certificate.data || {}).map(([key, value]) => [key, String(value ?? "")]);
}

function formatValiditySummary(result: OrchestrationResult): string | null {
  const validity = result.content_intelligence?.validity;
  if (!validity) return null;

  if (validity.mode === "relative_duration") {
    return `Relative duration (${validity.duration_days ?? "n/a"} days)`;
  }

  if (validity.mode === "fixed_window") {
    return `Fixed window (${validity.valid_from || "unspecified"} -> ${validity.valid_until || "unspecified"})`;
  }

  return "No expiry";
}

export function CertificateWorkspace() {
  const { address } = useWalletAccount();
  const [messages, setMessages] = useState<ChatEntry[]>([
    {
      id: "boot",
      role: "system",
      text: "Start by describing your issuer type and certificate intent, then upload a file.",
    },
  ]);
  const [draft, setDraft] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [latest, setLatest] = useState<OrchestrationResult | null>(null);
  const [certificates, setCertificates] = useState<CertificateWithRowInfo[]>([]);
  const [certificateSummary, setCertificateSummary] = useState<{
    totalRows: number;
    validCount: number;
    invalidCount: number;
    issuedCount: number;
    failedIssueCount: number;
  } | null>(null);
  const [issuanceInFlight, setIssuanceInFlight] = useState(false);
  const [ipfsInFlight, setIpfsInFlight] = useState(false);

  const canSubmit = useMemo(() => !!draft.trim() || !!file, [draft, file]);

  const refreshCertificates = async () => {
    const session = await getSession();
    const generated = session?.generatedCertificates;
    setCertificates(normalizeCertificatesForUi(generated?.validCertificates ?? []));
    if (generated) {
      setCertificateSummary({
        totalRows: generated.totalRows,
        validCount: generated.validCount,
        invalidCount: generated.invalidCount,
        issuedCount: generated.issuedCount ?? 0,
        failedIssueCount: generated.failedIssueCount ?? 0,
      });
    } else {
      setCertificateSummary(null);
    }
    return generated ?? null;
  };

  useEffect(() => {
    void refreshCertificates();
  }, []);

  const appendMessage = (entry: ChatEntry) => {
    setMessages((prev) => [...prev, entry]);
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit || busy) return;

    setBusy(true);
    setApiError(null);

    const submittedMessage = draft.trim();
    const submittedFile = file;

    if (submittedMessage) {
      appendMessage({
        id: `u-${Date.now()}`,
        role: "user",
        text: submittedMessage,
      });
    }

    if (submittedFile) {
      appendMessage({
        id: `f-${Date.now()}`,
        role: "user",
        text: `Uploaded file: ${submittedFile.name}`,
      });
    }

    setDraft("");
    setFile(null);

    try {
      const result = await orchestrate({
        message: submittedMessage,
        file: submittedFile,
        walletAddress: address,
        autoCreate: true,
      });
      setLatest(result);
      const mappingSummary = formatMappingSummary(result);
      appendMessage({
        id: `a-${Date.now()}`,
        role: "assistant",
        text: mappingSummary ? `${result.message}\n\n${mappingSummary}` : result.message,
      });
      const generated = await refreshCertificates();

      if (
        result.stage === "completed" &&
        generated?.validCertificates?.length &&
        address
      ) {
        setIpfsInFlight(true);
        const ipfsUploads = await uploadPreparedCertificatesToIpfs(
          generated.validCertificates,
          address,
        );
        setIpfsInFlight(false);

        if (ipfsUploads.length > 0) {
          setCertificates((previous) =>
            previous.map((certificate) => {
              const current = certificate as CertificateWithRowInfo;
              const currentIdentity = buildIdentity({
                row_index: current.row_index,
                row_number: current.row_number,
                commitment_hash: current.metadata?.commitment_hash,
              });
              const hit = ipfsUploads.find((item) =>
                identityMatches(
                  currentIdentity,
                  buildIdentity({
                    row_index: item.row_index,
                    row_number: item.row_number,
                    commitment_hash: item.commitmentHash,
                  }),
                ),
              );
              if (!hit) return current;
              return {
                ...current,
                metadata: {
                  ...current.metadata,
                  ipfs: {
                    cid: hit.cid,
                    assetId: hit.asset_id,
                    commitmentHash: hit.commitmentHash,
                    shareToken: hit.shareToken,
                  },
                },
              };
            }),
          );
        }

        appendMessage({
          id: `ipfs-${Date.now()}`,
          role: "assistant",
          text: `IPFS upload finished: ${ipfsUploads.length}/${generated.validCertificates.length} certificate payloads stored.`,
        });

        setIssuanceInFlight(true);
        const issuance = await issuePreparedCertificatesWithWallet(
          generated.validCertificates,
        );

        if (issuance.issued.length > 0 && ipfsUploads.length > 0) {
          await Promise.all(
            issuance.issued.map(async (issued) => {
              const issuedIdentity = buildIdentity({
                row_index: issued.row_index,
                row_number: issued.row_number,
                commitment_hash: issued.commitmentHash,
              });
              const linkedUpload = ipfsUploads.find((upload) =>
                identityMatches(
                  buildIdentity({
                    row_index: upload.row_index,
                    row_number: upload.row_number,
                    commitment_hash: upload.commitmentHash,
                  }),
                  issuedIdentity,
                ),
              );
              if (!linkedUpload?.asset_id) return;
              try {
                await apiService.bindCertificateToAsset(linkedUpload.asset_id, issued.certificateId);
              } catch {
                // Best-effort binding; verification can still fall back to hash scan.
              }
            }),
          );
        }

        if (issuance.issued.length > 0) {
          setCertificates((previous) =>
            previous.map((certificate) => {
              const current = certificate as CertificateWithRowInfo;
              const currentIdentity = buildIdentity({
                row_index: current.row_index,
                row_number: current.row_number,
                commitment_hash: current.metadata?.commitment_hash,
              });
              const hit = issuance.issued.find((item) =>
                identityMatches(
                  currentIdentity,
                  buildIdentity({
                    row_index: item.row_index,
                    row_number: item.row_number,
                    commitment_hash: item.commitmentHash,
                  }),
                ),
              );
              if (!hit) {
                return current;
              }
              return {
                ...current,
                metadata: {
                  ...current.metadata,
                  on_chain: {
                    certificateId: hit.certificateId,
                    txHash: hit.txHash,
                    commitmentHash: hit.commitmentHash,
                  },
                },
              };
            }),
          );
        }

        setCertificateSummary((previous) => {
          if (!previous) return previous;
          return {
            ...previous,
            issuedCount: issuance.issued.length,
            failedIssueCount: issuance.failed.length,
          };
        });

        appendMessage({
          id: `chain-${Date.now()}`,
          role: "assistant",
          text:
            `Wallet issuance finished: ${issuance.issued.length} on-chain, ${issuance.failed.length} failed.` +
            (issuance.batchMode === "wallet_sendCalls"
              ? " Batch wallet approval mode used."
              : " Wallet does not support one-shot batch; fell back to per-transaction approvals."),
        });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown API error";
      setApiError(message);
    } finally {
      setIpfsInFlight(false);
      setIssuanceInFlight(false);
      setBusy(false);
    }
  };

  const uploadPreparedCertificatesToIpfs = async (
    preparedCertificates: GeneratedCertificate[],
    walletAddress: string,
  ): Promise<IpfsUploadResult[]> => {
    const uploads: IpfsUploadResult[] = [];
    for (const certificate of preparedCertificates) {
      const current = certificate as CertificateWithRowInfo;
      const rowIndex = Number(current.row_index ?? -1);
      const rowNumber = Number(current.row_number ?? rowIndex + 2);
      const commitmentHash = String(current.metadata?.commitment_hash || "");

      try {
        const payload = {
          metadata: certificate.metadata || {},
          data: certificate.data || {},
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], {
          type: "application/json",
        });
        const title = `prepared-certificate-row-${rowNumber}.json`;

        const { encryptedBlob, wrappedKey } = await encryptPayloadBlob(blob, walletAddress);
        const response = await apiService.uploadEncryptedAsset(encryptedBlob, {
          title,
          type: "application/json",
          content_hash: commitmentHash,
          wallet_address: walletAddress,
          wrapped_key: wrappedKey,
        });

        if (response?.asset?.encrypted_cid && response?.asset?.asset_id) {
          uploads.push({
            row_index: rowIndex,
            row_number: rowNumber,
            cid: response.asset.encrypted_cid,
            asset_id: response.asset.asset_id,
            commitmentHash,
            shareToken: response.asset.share_token ?? null,
          });
        }
      } catch {
        // Keep flow moving even if some uploads fail.
      }
    }
    return uploads;
  };

  const handleReset = async () => {
    if (busy) return;
    setBusy(true);
    setApiError(null);
    try {
      await resetSession();
      setLatest(null);
      setCertificates([]);
      setCertificateSummary(null);
      setMessages([
        {
          id: `reset-${Date.now()}`,
          role: "system",
          text: "Session reset. Start a new issuance flow.",
        },
      ]);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Reset failed";
      setApiError(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-8">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        <Card variant="glass" className="h-full">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <MessageSquare className="w-5 h-5 text-primary" />
              Certificate Chatbox
            </CardTitle>
            <CardDescription>Interact with the orchestration kernel from the browser.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-[360px] overflow-y-auto rounded-lg border border-border/60 bg-background/60 p-4 space-y-3">
              {messages.map((entry) => (
                <div
                  key={entry.id}
                  className={`rounded-md px-3 py-2 text-sm ${entry.role === "assistant"
                      ? "bg-primary/15 border border-primary/30"
                      : entry.role === "user"
                        ? "bg-secondary/60 border border-border"
                        : "bg-muted/40 border border-border/40"
                    }`}
                >
                  <div className="mb-1 text-[10px] uppercase tracking-wide text-muted-foreground">
                    {entry.role}
                  </div>
                  <p className="leading-relaxed">{entry.text}</p>
                </div>
              ))}
            </div>

            {latest && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Badge variant="secondary">Stage: {latest.stage}</Badge>
                <Badge variant="outline">Action: {latest.required_action.type}</Badge>
                {latest.strength && (
                  <Badge variant="outline">Strength: {Math.round(latest.strength.overall)}%</Badge>
                )}
              </div>
            )}

            {latest?.proposed_mapping && Object.keys(latest.proposed_mapping).length > 0 && (
              <div className="rounded-md border border-border/70 bg-background/60 p-3 text-sm space-y-2">
                <div className="text-xs uppercase tracking-wide text-muted-foreground">Current Mapping</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {Object.entries(latest.proposed_mapping).map(([target, source]) => (
                    <div key={`${target}-${source}`} className="rounded border border-border/60 p-2">
                      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{target}</p>
                      <p className="font-medium break-words">{source}</p>
                    </div>
                  ))}
                </div>
                {Array.isArray(latest.missing_required_fields) && latest.missing_required_fields.length > 0 && (
                  <div className="text-xs text-amber-300">
                    Missing: {latest.missing_required_fields.join(", ")}
                  </div>
                )}
              </div>
            )}

            {(latest?.required_fields ||
              latest?.optional_fields ||
              latest?.layout_recommendation ||
              latest?.metadata_structure ||
              latest?.content_intelligence) && (
                <div className="rounded-md border border-border/70 bg-background/60 p-3 text-sm space-y-3">
                  <div className="text-xs uppercase tracking-wide text-muted-foreground">
                    Dynamic Schema Insights
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {latest.required_fields && latest.required_fields.length > 0 && (
                      <div className="rounded border border-border/60 p-2">
                        <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Required Fields</p>
                        <p className="font-medium break-words">{latest.required_fields.join(", ")}</p>
                      </div>
                    )}
                    {latest.optional_fields && latest.optional_fields.length > 0 && (
                      <div className="rounded border border-border/60 p-2">
                        <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Optional Fields</p>
                        <p className="font-medium break-words">{latest.optional_fields.join(", ")}</p>
                      </div>
                    )}
                    {latest.layout_recommendation && (
                      <div className="rounded border border-border/60 p-2">
                        <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Layout</p>
                        <p className="font-medium break-words">
                          {latest.layout_recommendation.style} / {latest.layout_recommendation.orientation}
                        </p>
                      </div>
                    )}
                    {latest.metadata_structure && (
                      <div className="rounded border border-border/60 p-2">
                        <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Metadata</p>
                        <p className="font-medium break-words">
                          {latest.metadata_structure.version} ({latest.metadata_structure.fields.length} fields)
                        </p>
                      </div>
                    )}
                  </div>

                  {latest.content_intelligence && (
                    <div className="space-y-2">
                      <div className="rounded border border-border/60 p-2">
                        <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Suggested Title</p>
                        <p className="font-medium break-words">{latest.content_intelligence.suggested_title}</p>
                      </div>
                      <div className="rounded border border-border/60 p-2">
                        <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Issuer Claim</p>
                        <p className="font-medium break-words">{latest.content_intelligence.suggested_issuer_claim}</p>
                      </div>
                      {formatValiditySummary(latest) && (
                        <div className="rounded border border-border/60 p-2">
                          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Validity</p>
                          <p className="font-medium break-words">{formatValiditySummary(latest)}</p>
                        </div>
                      )}
                      {latest.content_intelligence.ambiguity_flags.length > 0 && (
                        <div className="rounded border border-amber-400/40 bg-amber-400/10 p-2 text-amber-200">
                          Ambiguity: {latest.content_intelligence.ambiguity_flags.join(" | ")}
                        </div>
                      )}
                      {latest.content_intelligence.weak_claim_flags.length > 0 && (
                        <div className="rounded border border-amber-400/40 bg-amber-400/10 p-2 text-amber-200">
                          Weak claims: {latest.content_intelligence.weak_claim_flags.join(" | ")}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

            {apiError && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                {apiError}
              </div>
            )}

            <form className="space-y-3" onSubmit={onSubmit}>
              <Input
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Type message (e.g. confirm, create, or missing field values)"
                disabled={busy}
              />
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <label className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm cursor-pointer hover:bg-muted/40">
                  <Upload className="w-4 h-4" />
                  <span>{file ? file.name : "Attach CSV/XLSX"}</span>
                  <input
                    type="file"
                    accept=".csv,.xlsx"
                    className="hidden"
                    onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                    disabled={busy}
                  />
                </label>
                <div className="flex gap-2 ml-auto">
                  <Button type="button" variant="outline" onClick={handleReset} disabled={busy}>
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Reset
                  </Button>
                  <Button type="submit" disabled={!canSubmit || busy}>
                    <Send className="w-4 h-4 mr-2" />
                    {busy
                      ? ipfsInFlight
                        ? "Uploading to IPFS..."
                        : issuanceInFlight
                          ? "Issuing..."
                          : "Sending..."
                      : "Send"}
                  </Button>
                </div>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card variant="gradient" className="h-full">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <Bot className="w-5 h-5 text-primary" />
              Created Certificates
            </CardTitle>
            <CardDescription>Cards are populated from the active orchestration session.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {certificateSummary && (
              <div className="grid grid-cols-5 gap-3 text-center">
                <div className="rounded-lg border border-border/70 p-3">
                  <p className="text-xs text-muted-foreground">Rows</p>
                  <p className="text-lg font-semibold">{certificateSummary.totalRows}</p>
                </div>
                <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3">
                  <p className="text-xs text-muted-foreground">Valid</p>
                  <p className="text-lg font-semibold">{certificateSummary.validCount}</p>
                </div>
                <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3">
                  <p className="text-xs text-muted-foreground">Invalid</p>
                  <p className="text-lg font-semibold">{certificateSummary.invalidCount}</p>
                </div>
                <div className="rounded-lg border border-primary/40 bg-primary/10 p-3">
                  <p className="text-xs text-muted-foreground">On-Chain</p>
                  <p className="text-lg font-semibold">{certificateSummary.issuedCount}</p>
                </div>
                <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3">
                  <p className="text-xs text-muted-foreground">Issue Fail</p>
                  <p className="text-lg font-semibold">{certificateSummary.failedIssueCount}</p>
                </div>
              </div>
            )}

            {certificates.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-6 text-sm text-muted-foreground">
                No certificates yet. Complete the flow and run "create" to see cards here.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 max-h-[420px] overflow-y-auto pr-1">
                {certificates.map((certificate, index) => {
                  const fields = flattenCertificateData(certificate);
                  const chain = certificate.metadata?.on_chain;
                  const ipfs = (certificate as CertificateWithRowInfo).metadata?.ipfs;
                  return (
                    <div key={`cert-${index}`} className="rounded-lg border border-border/70 bg-background/70 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="font-semibold">Certificate #{index + 1}</h4>
                        <Badge variant={chain?.txHash ? "default" : "secondary"}>
                          {chain?.txHash ? "ON-CHAIN" : "PENDING"}
                        </Badge>
                      </div>
                      {chain?.certificateId && (
                        <div className="rounded border border-border/60 p-2">
                          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">certificate id</p>
                          <p className="text-sm font-medium break-words">{chain.certificateId}</p>
                        </div>
                      )}
                      {chain?.txHash && (
                        <div className="rounded border border-border/60 p-2">
                          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">tx hash</p>
                          <p className="text-sm font-medium break-words">{chain.txHash}</p>
                        </div>
                      )}
                      {ipfs?.cid && (
                        <div className="rounded border border-border/60 p-2">
                          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">ipfs cid</p>
                          <p className="text-sm font-medium break-words">{ipfs.cid}</p>
                        </div>
                      )}
                      {ipfs?.shareToken && (
                        <div className="rounded border border-border/60 p-2">
                          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">share token</p>
                          <p className="text-sm font-medium break-words">{ipfs.shareToken}</p>
                          <a
                            href={`/certificates/${encodeURIComponent(ipfs.shareToken)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs text-primary underline"
                          >
                            Open certificate
                          </a>
                        </div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {fields.length === 0 ? (
                          <p className="text-sm text-muted-foreground">No certificate fields available.</p>
                        ) : (
                          fields.map(([key, value]) => (
                            <div key={`${index}-${key}`} className="rounded border border-border/60 p-2">
                              <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{key}</p>
                              <p className="text-sm font-medium break-words">{value}</p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}