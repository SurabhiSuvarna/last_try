
import { FormEvent, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Send, Loader2, Sparkles, FormInput, Paperclip, X, TableIcon } from "lucide-react";
import * as XLSX from "xlsx";
import { certificatesApi } from "@/api/certificates";
import { Button } from "@/components/ui/button";
import {
  sendCertificateChatMessage,
  type ChatMessage,
  type DynamicCertificateSchema,
} from "../services/certAgentApi";
import { ChatBubble, CertificateSchemaPreview } from "../components/CertificateChatComponents";
import { CertificateLivePreview } from "../components/CertificateLivePreview";
import type { CertSvgData } from "../utils/certificateSvg";
import { deriveCertificatePreviewData } from "../utils/schemaPreviewData";

// ─── Static form ──────────────────────────────────────────────────────────────
import { Check, ChevronRight } from "lucide-react";
import { certificatesApi as certApi } from "@/api/certificates";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { SignaturePad } from "@/features/certificates/components/SignaturePad";
import { buildCertificatePayload } from "@/features/certificates/services/certificateFormService";
import { useChainId } from "wagmi";
import { useWalletAccount } from "@/hooks/useWalletAccount";
import { API_BASE_URL } from "@/lib/apiConfig";
import { getAuthTokenFromStorage } from "@/services/sessionStorage";

interface RequestState {
  request_id?: string;
  requester_email?: string;
  requester_fullname?: string;
}

// ✅ Look up holder wallet by email
async function fetchHolderWallet(email: string): Promise<string | null> {
  const token = getAuthTokenFromStorage();
  try {
    const res = await fetch(
      `${API_BASE_URL}/requests/holder-wallet?email=${encodeURIComponent(email)}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data.wallet_address || null;
  } catch {
    return null;
  }
}

// ✅ Save certificate data to the certificates table
async function saveCertificateRecord(assetId: string | null, metadata: Record<string, unknown>): Promise<void> {
  const token = getAuthTokenFromStorage();
  if (!token) {
    console.warn("saveCertificateRecord: no auth token, skipping");
    return;
  }
  // Strip undefined values so JSON.stringify produces a clean object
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

type WizardStep = 1 | 2 | 3 | 4;
const STEPS = [
  { id: 1, title: "Data Entry" },
  { id: 2, title: "Review & Sign" },
  { id: 3, title: "Metadata" },
  { id: 4, title: "Publish" },
];

interface StaticFormProps {
  title: string; setTitle: (v: string) => void;
  recipient: string; setRecipient: (v: string) => void;
  description: string; setDescription: (v: string) => void;
  date: string; setDate: (v: string) => void;
  issuerName: string; setIssuerName: (v: string) => void;
  issuerWallet?: string;
  issuerChainId?: number;
  signature: string | null; setSignature: (v: string | null) => void;
  requestState?: RequestState;
}

function StaticIssuanceForm({
  title, setTitle,
  recipient, setRecipient,
  description, setDescription,
  date, setDate,
  issuerName, setIssuerName,
  issuerWallet,
  issuerChainId,
  signature, setSignature,
  requestState,
}: StaticFormProps) {
  const navigate = useNavigate();
  const [step, setStep] = useState<WizardStep>(1);
  const [busy, setBusy] = useState(false);
  const [outputFormat, setOutputFormat] = useState<"PDF" | "PNG" | "JPG" | "WebP">("PDF");
  const [claimType, setClaimType] = useState("Certificate");
  const [claimId, setClaimId] = useState("");
  const [customFields, setCustomFields] = useState<Array<{ label: string; value: string }>>([{ label: "", value: "" }]);

  const canStep1 = Boolean(title.trim() && recipient.trim() && description.trim());
  const canStep2 = Boolean(issuerName.trim());

  const addField = () => setCustomFields((p) => [...p, { label: "", value: "" }]);
  const updateField = (i: number, k: "label" | "value", v: string) =>
    setCustomFields((p) => p.map((f, idx) => (idx === i ? { ...f, [k]: v } : f)));
  const removeField = (i: number) =>
    setCustomFields((p) => (p.length === 1 ? [{ label: "", value: "" }] : p.filter((_, idx) => idx !== i)));

  const publish = async () => {
    setBusy(true);
    try {
      let holderWallet = issuerWallet || "";
      if (requestState?.requester_email) {
        const found = await fetchHolderWallet(requestState.requester_email);
        if (found) holderWallet = found;
      }

      const payload = buildCertificatePayload({ title, recipient, description, claimType, customFields });
      const chain = await certApi.createCertificateCommitment(payload);

      // ✅ Persist certificate data to the certificates table
      await saveCertificateRecord(null, {
        title, recipient, description, date, issuerName,
        issuerWallet: holderWallet,
        claimType, claimId,
        customFields: customFields.filter((f) => f.label.trim()),
        commitmentHash: chain.commitmentHash,
        request_id: requestState?.request_id,
        recipient_email: requestState?.requester_email,
        outputFormat,
      });

      if (requestState?.requester_email) {
  fetch(`${API_BASE_URL}/ai/summary/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: requestState.requester_email }),
  }).catch(() => null);
}

      toast.success("Metadata generated and commitment registered.");
      navigate("/certificates/preview", {
        state: {
          title, recipient, description, date, issuerName,
          issuerWallet: holderWallet,
          issuerChainId,
          signature, claimType, claimId, outputFormat,
          commitmentHash: chain.commitmentHash,
          request_id: requestState?.request_id,
          recipient_email: requestState?.requester_email,
        },
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to publish certificate");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      {requestState?.requester_fullname && (
        <div className="rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
          <p className="font-medium text-primary">Issuing for: {requestState.requester_fullname}</p>
          {requestState.requester_email && (
            <p className="text-xs text-muted-foreground mt-0.5">{requestState.requester_email}</p>
          )}
        </div>
      )}

      <nav aria-label="Progress">
        <ol role="list" className="flex items-center">
          {STEPS.map((s, index) => (
            <li key={s.title} className={`relative ${index !== STEPS.length - 1 ? "pr-8 sm:pr-20" : ""}`}>
              <div className="absolute inset-0 flex items-center" aria-hidden="true">
                {index !== STEPS.length - 1 && <div className={`h-0.5 w-full ${step > s.id ? "bg-primary" : "bg-muted"}`} />}
              </div>
              <div className={`relative flex h-8 w-8 items-center justify-center rounded-full border-2 ${step > s.id ? "border-primary bg-primary text-primary-foreground" : step === s.id ? "border-primary bg-background text-primary" : "border-muted bg-background text-muted-foreground"}`}>
                {step > s.id ? <Check className="h-5 w-5" /> : <span className="text-sm font-medium">{s.id}</span>}
              </div>
              <span className={`absolute -bottom-6 left-1/2 -translate-x-1/2 text-xs font-medium whitespace-nowrap ${step >= s.id ? "text-foreground" : "text-muted-foreground"}`}>{s.title}</span>
            </li>
          ))}
        </ol>
      </nav>

      <div className="mt-12 animate-fade-in">
        <Card variant="glass" className="border-white/10 shadow-2xl">
          {step === 1 && (
            <>
              <CardHeader><CardTitle>1. Data Entry</CardTitle><CardDescription>Enter the core details of the certificate.</CardDescription></CardHeader>
              <CardContent className="space-y-6">
                <FormField label="Certificate Title" hint="E.g. Full-Stack Web Development Bootcamp"><Input value={title} onChange={(e) => setTitle(e.target.value)} /></FormField>
                <FormField label="Recipient Name" hint="Full legal name"><Input value={recipient} onChange={(e) => setRecipient(e.target.value)} /></FormField>
                <FormField label="Description" hint="Brief explanation of the credential"><Input value={description} onChange={(e) => setDescription(e.target.value)} /></FormField>
                <FormField label="Issue Date"><Input type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} /></FormField>
              </CardContent>
              <CardFooter className="flex justify-between border-t p-6">
                <Button variant="ghost" onClick={() => navigate("/dashboard")}>Cancel</Button>
                <Button onClick={() => setStep(2)} disabled={!canStep1} className="gap-2">Next <ChevronRight className="h-4 w-4" /></Button>
              </CardFooter>
            </>
          )}
          {step === 2 && (
            <>
              <CardHeader><CardTitle>2. Review & Sign</CardTitle><CardDescription>Provide authorized issuer details.</CardDescription></CardHeader>
              <CardContent className="space-y-6">
                <FormField label="Issuer Name"><Input value={issuerName} onChange={(e) => setIssuerName(e.target.value)} className="bg-background/50 backdrop-blur-sm" /></FormField>
                <FormField label="Issuer Signature"><div className="rounded-xl border border-white/10 bg-background/40 backdrop-blur-md p-2 overflow-hidden"><SignaturePad value={signature} onChange={setSignature} /></div></FormField>
                <FormField label="Output Format">
                  <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={outputFormat} onChange={(e) => setOutputFormat(e.target.value as "PDF" | "PNG" | "JPG" | "WebP")}>
                    <option value="PDF">PDF Document</option>
                    <option value="PNG">PNG Image</option>
                    <option value="JPG">JPG Image</option>
                    <option value="WebP">WebP Image</option>
                  </select>
                </FormField>
              </CardContent>
              <CardFooter className="flex justify-between border-t p-6">
                <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
                <Button onClick={() => setStep(3)} disabled={!canStep2} className="gap-2">Next <ChevronRight className="h-4 w-4" /></Button>
              </CardFooter>
            </>
          )}
          {step === 3 && (
            <>
              <CardHeader><CardTitle>3. Metadata</CardTitle><CardDescription>Add structured, verifiable metadata.</CardDescription></CardHeader>
              <CardContent className="space-y-6">
                <div className="grid gap-6 md:grid-cols-2">
                  <FormField label="Claim Type"><Input value={claimType} onChange={(e) => setClaimType(e.target.value)} /></FormField>
                  <FormField label="Claim ID" hint="Optional reference number"><Input value={claimId} onChange={(e) => setClaimId(e.target.value)} /></FormField>
                </div>
                <div className="space-y-4">
                  <p className="text-sm font-medium">Custom Attributes</p>
                  {customFields.map((f, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <Input placeholder="Key (e.g. Grade)" value={f.label} onChange={(e) => updateField(i, "label", e.target.value)} className="flex-1" />
                      <Input placeholder="Value (e.g. A+)" value={f.value} onChange={(e) => updateField(i, "value", e.target.value)} className="flex-1" />
                      <Button type="button" variant="ghost" size="icon" onClick={() => removeField(i)}>&times;</Button>
                    </div>
                  ))}
                  <Button type="button" variant="secondary" size="sm" onClick={addField}>+ Add Attribute</Button>
                </div>
              </CardContent>
              <CardFooter className="flex justify-between border-t p-6">
                <Button variant="outline" onClick={() => setStep(2)}>Back</Button>
                <Button onClick={() => setStep(4)} className="gap-2">Review <ChevronRight className="h-4 w-4" /></Button>
              </CardFooter>
            </>
          )}
          {step === 4 && (
            <>
              <CardHeader><CardTitle>4. Publish</CardTitle><CardDescription>Final review before committing to blockchain.</CardDescription></CardHeader>
              <CardContent>
                <div className="rounded-xl border border-white/10 bg-background/40 backdrop-blur-md p-6 space-y-4 text-sm shadow-inner">
                  <div className="grid grid-cols-2 gap-y-4">
                    <div><span className="text-muted-foreground mr-2">Title:</span><span className="font-medium">{title}</span></div>
                    <div><span className="text-muted-foreground mr-2">Recipient:</span><span className="font-medium">{recipient}</span></div>
                    <div><span className="text-muted-foreground mr-2">Issuer:</span><span className="font-medium">{issuerName}</span></div>
                    <div><span className="text-muted-foreground mr-2">Type:</span><span className="font-medium">{claimType}</span></div>
                  </div>
                </div>
              </CardContent>
              <CardFooter className="flex justify-between border-t p-6 bg-secondary/30">
                <Button variant="outline" onClick={() => setStep(3)}>Back</Button>
                <Button onClick={publish} disabled={busy} size="lg" className="gap-2">
                  {busy ? "Publishing..." : "Sign & Publish"}
                </Button>
              </CardFooter>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

const WELCOME_MESSAGE: ChatMessage = {
  role: "assistant",
  content: "Hi there. What would you like to certify today: an achievement, course, compliance standard, or award?",
};

export default function IssuerCreateCertificatePage() {
  const navigate = useNavigate();
  const { state: locationState } = useLocation();
  const requestState = (locationState ?? {}) as RequestState;

  const { address } = useWalletAccount();
  const chainId = useChainId();
  const [mode, setMode] = useState<"chat" | "form">("chat");

  const [title, setTitle] = useState("");
  const [recipient, setRecipient] = useState(requestState.requester_fullname || "");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 16));
  const [issuerName, setIssuerName] = useState("");
  const [signature, setSignature] = useState<string | null>(null);

  const formPreviewData: CertSvgData = {
    title, recipient, description, date, issuerName,
    issuerWallet: address || "",
    issuerChainId: chainId,
    signature,
  };

  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [schema, setSchema] = useState<DynamicCertificateSchema | null>(null);
  const [phase, setPhase] = useState<string>("discovery");
  const [publishing, setPublishing] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const chatPreviewData: CertSvgData = deriveCertificatePreviewData({
    schema, messages,
    fallbackIssuerName: issuerName,
    fallbackIssuerWallet: address || "",
    fallbackIssuerChainId: chainId,
    fallbackDate: date,
  });

  const [batchRows, setBatchRows] = useState<Record<string, string>[]>([]);
  const [batchColumns, setBatchColumns] = useState<string[]>([]);
  const [batchFileName, setBatchFileName] = useState<string | null>(null);
  const batchInputRef = useRef<HTMLInputElement>(null);

  const parseBatchFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = new Uint8Array(ev.target!.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<Record<string, string>>(ws, { defval: "" });
        if (rows.length === 0) { toast.error("Spreadsheet is empty."); return; }
        const cols = Object.keys(rows[0]);
        setBatchRows(rows); setBatchColumns(cols); setBatchFileName(file.name);
        toast.success(`Loaded ${rows.length} row${rows.length !== 1 ? "s" : ""} from ${file.name}`);
      } catch {
        toast.error("Could not parse the file.");
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleBatchFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) parseBatchFile(f);
    e.target.value = "";
  };

  const sendBatchToAgent = async () => {
    if (batchRows.length === 0 || thinking) return;
    const preview = batchRows.slice(0, 5)
      .map((r, i) => `Row ${i + 1}: ` + batchColumns.map((c) => `${c}=${String(r[c]) || "—"}`).join(", "))
      .join("\n");
    const text =
      `I have a batch of ${batchRows.length} recipients from "${batchFileName ?? "spreadsheet"}"` +
      ` with the following columns: ${batchColumns.join(", ")}.\n\n` +
      `Here are the first ${Math.min(5, batchRows.length)} rows:\n${preview}\n\n` +
      `Please design a certificate schema that covers all these columns so I can issue ${batchRows.length} certificates in bulk.`;
    const userMsg: ChatMessage = { role: "user", content: text };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setThinking(true);
    try {
      const response = await sendCertificateChatMessage(nextMessages);
      setMessages((prev) => [...prev, { role: "assistant", content: response.reply }]);
      if (response.schema) setSchema(response.schema);
      setPhase(response.phase);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Agent error.");
    } finally {
      setThinking(false);
    }
  };

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, thinking]);

  const sendMessage = async (e: FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || thinking) return;
    const userMsg: ChatMessage = { role: "user", content: text };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput("");
    setThinking(true);
    try {
      const response = await sendCertificateChatMessage(nextMessages);
      setMessages((prev) => [...prev, { role: "assistant", content: response.reply }]);
      if (response.schema) setSchema(response.schema);
      setPhase(response.phase);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Agent error. Make sure the agents server is running.");
      setMessages((prev) => [...prev, { role: "assistant", content: "❌ I encountered an error connecting to the AI agent." }]);
    } finally {
      setThinking(false);
    }
  };

  const handlePublish = async (finalSchema: DynamicCertificateSchema) => {
    setPublishing(true);
    try {
      const previewData = deriveCertificatePreviewData({
        schema: finalSchema, messages,
        fallbackIssuerName: issuerName,
        fallbackIssuerWallet: address || "",
        fallbackIssuerChainId: chainId,
        fallbackDate: date,
      });

      let holderWallet = previewData.issuerWallet || address || "";
      if (requestState.requester_email) {
        const found = await fetchHolderWallet(requestState.requester_email);
        if (found) holderWallet = found;
      }

      const commitmentPayload = {
        content: JSON.stringify(finalSchema),
        title: finalSchema.title || previewData.title || "Certificate",
        category: finalSchema.category,
        description: previewData.description || finalSchema.use_case,
        recipientType: "individual",
        recipientId: previewData.recipient || "N/A",
        certificateDetails: finalSchema.fields.map((f) => ({ label: f.label, value: String(f.value ?? "") })),
      };

      const chain = await certificatesApi.createCertificateCommitment(commitmentPayload);

      // ✅ Persist certificate data to the certificates table
      await saveCertificateRecord(null, {
        title: finalSchema.title || previewData.title || "Certificate",
        recipient: previewData.recipient,
        description: previewData.description || finalSchema.use_case,
        date: previewData.date,
        issuerName: previewData.issuerName || "",
        issuerWallet: holderWallet,
        issuerChainId: previewData.issuerChainId || chainId,
        category: finalSchema.category,
        fields: finalSchema.fields,
        commitmentHash: chain.commitmentHash,
        request_id: requestState.request_id,
        recipient_email: requestState.requester_email,
      });

      if (requestState?.requester_email) {
  fetch(`${API_BASE_URL}/ai/summary/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: requestState.requester_email }),
  }).catch(() => null);
}

      toast.success("Certificate schema committed to blockchain.");
      navigate("/certificates/preview", {
        state: {
          title: finalSchema.title || previewData.title || "Certificate",
          recipient: previewData.recipient,
          description: previewData.description || finalSchema.use_case,
          date: previewData.date,
          issuerName: previewData.issuerName || "",
          issuerWallet: holderWallet,
          issuerChainId: previewData.issuerChainId || chainId,
          schema: finalSchema,
          commitmentHash: chain.commitmentHash,
          request_id: requestState.request_id,
          recipient_email: requestState.requester_email,
        },
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to publish.");
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-64px)]">
      <div className="shrink-0 flex items-center justify-between px-6 py-4 border-b border-border bg-background">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Issue Certificate</h1>
          <p className="text-sm text-muted-foreground">
            {requestState.requester_fullname
              ? `Issuing for: ${requestState.requester_fullname}`
              : "AI-powered certificate design agent"}
          </p>
        </div>
        <div className="flex items-center gap-2 p-1 bg-muted/40 rounded-lg">
          <button onClick={() => setMode("chat")} className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all ${mode === "chat" ? "bg-background shadow text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
            <Sparkles className="h-3.5 w-3.5" /> AI Chat
          </button>
          <button onClick={() => setMode("form")} className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all ${mode === "form" ? "bg-background shadow text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
            <FormInput className="h-3.5 w-3.5" /> Static Form
          </button>
        </div>
      </div>

      <div className="flex flex-1 min-h-0">
        {mode === "form" ? (
          <div className="flex-1 overflow-y-auto p-6 border-r border-border">
            <StaticIssuanceForm
              title={title} setTitle={setTitle}
              recipient={recipient} setRecipient={setRecipient}
              description={description} setDescription={setDescription}
              date={date} setDate={setDate}
              issuerName={issuerName} setIssuerName={setIssuerName}
              issuerWallet={address || ""}
              issuerChainId={chainId}
              signature={signature} setSignature={setSignature}
              requestState={requestState}
            />
          </div>
        ) : (
          <div className="flex flex-col w-[55%] border-r border-border min-h-0">
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-4">
              {batchRows.length > 0 && (
                <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm font-semibold text-primary">
                      <TableIcon className="h-4 w-4" />
                      Batch: {batchRows.length} rows · {batchFileName}
                    </div>
                    <button onClick={() => { setBatchRows([]); setBatchColumns([]); setBatchFileName(null); }} className="text-muted-foreground hover:text-foreground transition-colors">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {batchColumns.map((col) => (
                      <span key={col} className="rounded-full bg-primary/10 border border-primary/20 px-2 py-0.5 text-[11px] font-medium text-primary">{col}</span>
                    ))}
                  </div>
                  <button onClick={() => { void sendBatchToAgent(); }} disabled={thinking} className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold py-1.5 px-3 transition-all hover:bg-primary/90 active:scale-95 disabled:opacity-50">
                    {thinking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                    Describe batch to agent
                  </button>
                </div>
              )}
              {messages.map((msg, i) => <ChatBubble key={i} role={msg.role} content={msg.content} />)}
              {thinking && (
                <div className="flex gap-3">
                  <div className="h-8 w-8 shrink-0 rounded-full bg-muted border border-border flex items-center justify-center">
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  </div>
                  <div className="bg-muted/40 border border-border rounded-2xl rounded-tl-sm px-4 py-3">
                    <div className="flex gap-1 items-center h-5">
                      <span className="w-2 h-2 bg-muted-foreground/60 rounded-full animate-bounce [animation-delay:0ms]" />
                      <span className="w-2 h-2 bg-muted-foreground/60 rounded-full animate-bounce [animation-delay:150ms]" />
                      <span className="w-2 h-2 bg-muted-foreground/60 rounded-full animate-bounce [animation-delay:300ms]" />
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div className="shrink-0 border-t border-border p-4">
              <input ref={batchInputRef} type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={handleBatchFileInput} />
              <form onSubmit={sendMessage} className="flex gap-2 items-end">
                <button type="button" onClick={() => batchInputRef.current?.click()} disabled={thinking} title="Upload CSV or Excel for batch issuance" className="shrink-0 h-12 w-12 rounded-xl border border-input bg-muted/40 flex items-center justify-center text-muted-foreground transition-all hover:text-primary hover:border-primary/40 hover:bg-primary/5 disabled:opacity-40">
                  <Paperclip className="h-5 w-5" />
                </button>
                <textarea value={input} onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void sendMessage(e as unknown as FormEvent); } }}
                  placeholder="Describe what you want to certify... (Enter to send, Shift+Enter for new line)"
                  rows={2} disabled={thinking}
                  className="flex-1 resize-none rounded-xl border border-input bg-background px-4 py-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-50 leading-relaxed"
                />
                <button type="submit" disabled={!input.trim() || thinking} className="shrink-0 h-12 w-12 rounded-xl bg-primary text-primary-foreground flex items-center justify-center transition-all hover:bg-primary/90 active:scale-95 disabled:opacity-40">
                  {thinking ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
                </button>
              </form>
              <p className="text-xs text-muted-foreground mt-2 text-center">
                Powered by Certisure AI Agent · Groq Llama 3.3 70B · <span className="opacity-60">📎 CSV/XLSX for batch issuance</span>
              </p>
            </div>
          </div>
        )}

        <div className={`flex flex-col min-h-0 overflow-y-auto border-l border-border ${mode === "form" ? "w-[48%] min-w-[360px]" : "flex-1"}`}>
          {mode === "form" ? (
            <CertificateLivePreview formData={formPreviewData} />
          ) : (
            <div className="flex flex-col">
              <div className="shrink-0 border-b border-border">
                <CertificateLivePreview agentSchema={schema} formData={chatPreviewData} />
              </div>
              <div className="flex-1">
                <CertificateSchemaPreview schema={schema} onPublish={handlePublish} publishing={publishing} phase={phase} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
