import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FilePlus2, ArrowLeft, ArrowRight, Send, Clock, CheckCircle,
  XCircle, BadgeCheck, X, ExternalLink,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthSession } from "@/features/auth/hooks/useAuthSession";
import { toast } from "sonner";
import { API_BASE_URL } from "@/lib/apiConfig";
import { getAuthTokenFromStorage } from "@/services/sessionStorage";
import { certificatesApi } from "@/api/certificates";
import { useAccount } from "wagmi";

// ─── Types ────────────────────────────────────────────────────────────────────

interface CertificateRequest {
  request_id: string;
  issuer_email: string;
  description: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  created_at: string;
}

interface Verification {
  verification_id: string;
  issuer_email: string;
  description?: string;
  asset_id: string | null;
  status: "SENT" | "PENDING" | "VERIFIED" | "REJECTED";
  created_at: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function authHeaders() {
  const token = getAuthTokenFromStorage();
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function apiPost(path: string, body: object) {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as any)?.message || "Request failed");
  }
  return res.json();
}

async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, { headers: authHeaders() });
  if (!res.ok) throw new Error("Failed to fetch");
  return res.json();
}

async function apiDelete(path: string) {
  const res = await fetch(`${API_BASE_URL}${path}`, { method: "DELETE", headers: authHeaders() });
  if (!res.ok) throw new Error("Delete failed");
  return res.json();
}

async function apiPatch(path: string, body: object) {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: "PATCH",
    headers: authHeaders(),
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error("Update failed");
  return res.json();
}

// ─── Status configs ───────────────────────────────────────────────────────────

const REQ_STATUS: Record<string, { label: string; icon: any; variant: any }> = {
  PENDING: { label: "Pending", icon: Clock, variant: "secondary" },
  APPROVED: { label: "Approved", icon: CheckCircle, variant: "outline" },
  REJECTED: { label: "Rejected", icon: XCircle, variant: "destructive" },
};

const VER_STATUS: Record<string, { label: string; icon: any; variant: any }> = {
  SENT: { label: "Sent", icon: Clock, variant: "secondary" },
  PENDING: { label: "Pending", icon: Clock, variant: "secondary" },
  VERIFIED: { label: "Verified", icon: CheckCircle, variant: "outline" },
  REJECTED: { label: "Rejected", icon: XCircle, variant: "destructive" },
};

// ─── Modal wrapper ────────────────────────────────────────────────────────────

function Modal({ title, onClose, children }: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ─── Edit Description Modal ───────────────────────────────────────────────────

function EditDescriptionModal({ current, onClose, onSave }: {
  current: string;
  onClose: () => void;
  onSave: (desc: string) => Promise<void>;
}) {
  const [value, setValue] = useState(current);
  const [loading, setLoading] = useState(false);

  return (
    <Modal title="Edit Description" onClose={onClose}>
      <div className="space-y-4">
        <Textarea value={value} onChange={(e) => setValue(e.target.value)} rows={4} />
        <Button
          className="w-full"
          disabled={loading}
          onClick={async () => {
            setLoading(true);
            await onSave(value).finally(() => setLoading(false));
          }}
        >
          {loading ? "Saving..." : "Save"}
        </Button>
      </div>
    </Modal>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function RequestCertificatePage() {
  const navigate = useNavigate();
  const { user } = useAuthSession();

  const [showRequestModal, setShowRequestModal] = useState(false);
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [editRequest, setEditRequest] = useState<CertificateRequest | null>(null);
  const [editVerification, setEditVerification] = useState<Verification | null>(null);

  const [myRequests, setMyRequests] = useState<CertificateRequest[]>([]);
  const [myVerifications, setMyVerifications] = useState<Verification[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(true);
  const [verificationsLoading, setVerificationsLoading] = useState(true);

  useEffect(() => {
    if (!user?.email) return;
    apiGet<CertificateRequest[]>(`/requests?requester_email=${encodeURIComponent(user.email)}`)
      .then(setMyRequests).catch(() => {}).finally(() => setRequestsLoading(false));
  }, [user?.email]);

  useEffect(() => {
    if (!user?.email) return;
    apiGet<Verification[]>(`/verifications?requester_email=${encodeURIComponent(user.email)}`)
      .then(setMyVerifications).catch(() => {}).finally(() => setVerificationsLoading(false));
  }, [user?.email]);

  // ── Request actions ──
  const remindRequest = async (requestId: string) => {
    try {
      await apiPost(`/requests/${requestId}/remind`, {});
      toast.success("Reminder sent to issuer");
    } catch (e: any) { toast.error(e?.message || "Failed to send reminder"); }
  };

  const withdrawRequest = async (requestId: string) => {
    try {
      await apiDelete(`/requests/${requestId}`);
      setMyRequests((prev) => prev.filter((r) => r.request_id !== requestId));
      toast.success("Request withdrawn");
    } catch (e: any) { toast.error(e?.message || "Failed to withdraw"); }
  };

  const saveRequestEdit = async (requestId: string, description: string) => {
    try {
      await apiPatch(`/requests/${requestId}`, { description });
      setMyRequests((prev) => prev.map((r) => r.request_id === requestId ? { ...r, description } : r));
      setEditRequest(null);
      toast.success("Request updated");
    } catch (e: any) { toast.error(e?.message || "Failed to update"); }
  };

  // ── Verification actions ──
  const remindVerification = async (verificationId: string) => {
    try {
      await apiPost(`/verifications/${verificationId}/remind`, {});
      toast.success("Reminder sent to issuer");
    } catch (e: any) { toast.error(e?.message || "Failed to send reminder"); }
  };

  const withdrawVerification = async (verificationId: string) => {
    try {
      await apiDelete(`/verifications/${verificationId}`);
      setMyVerifications((prev) => prev.filter((v) => v.verification_id !== verificationId));
      toast.success("Verification withdrawn");
    } catch (e: any) { toast.error(e?.message || "Failed to withdraw"); }
  };

  const saveVerificationEdit = async (verificationId: string, description: string) => {
    try {
      await apiPatch(`/verifications/${verificationId}`, { description });
      setMyVerifications((prev) => prev.map((v) => v.verification_id === verificationId ? { ...v, description } : v));
      setEditVerification(null);
      toast.success("Updated");
    } catch (e: any) { toast.error(e?.message || "Failed to update"); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-semibold">Certificates</h1>
          <p className="text-sm text-muted-foreground">Request a certificate from an issuer or submit one for verification.</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">

        {/* LEFT — Request Certificate */}
        <div className="space-y-4">
          <Card className="transition hover:border-primary/40 flex flex-col cursor-pointer" onClick={() => setShowRequestModal(true)}>
            <CardHeader className="pb-3 flex-1">
              <CardTitle className="flex items-center gap-2 text-base">
                <FilePlus2 className="h-4 w-4 text-primary" />Request Certificate
              </CardTitle>
              <CardDescription>Request a certificate from an organization or issuer.</CardDescription>
            </CardHeader>
            <CardContent>
              <Button className="w-full justify-between" onClick={(e) => { e.stopPropagation(); setShowRequestModal(true); }}>
                Open <ArrowRight className="h-4 w-4" />
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <FilePlus2 className="h-4 w-4 text-primary" />My Requests
              </CardTitle>
              <CardDescription>Track your certificate requests.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {requestsLoading && <Skeleton className="h-20 w-full" />}
              {!requestsLoading && !myRequests.length && (
                <p className="text-sm text-muted-foreground text-center py-6">No requests yet. Click "Open" above to send one.</p>
              )}
              {myRequests.map((r) => {
                const cfg = REQ_STATUS[r.status];
                const Icon = cfg.icon;
                const isPending = r.status === "PENDING";
                return (
                  <div key={r.request_id} className="rounded-md border border-border p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium">{r.issuer_email}</p>
                      <Badge variant={cfg.variant} className="text-xs gap-1">
                        <Icon className="h-3 w-3" />{cfg.label}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-2">{r.description}</p>
                    <p className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleDateString()}</p>
                    {isPending && (
                      <div className="flex items-center gap-2 pt-1 flex-wrap">
                        <Button variant="outline" size="sm" className="h-7 px-2 text-xs" onClick={() => remindRequest(r.request_id)}>Remind</Button>
                        <Button variant="outline" size="sm" className="h-7 px-2 text-xs" onClick={() => withdrawRequest(r.request_id)}>Withdraw</Button>
                        <Button variant="outline" size="sm" className="h-7 px-2 text-xs" onClick={() => setEditRequest(r)}>Edit</Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>

        {/* RIGHT — Verify Certificate */}
        <div className="space-y-4">
          <Card className="transition hover:border-primary/40 flex flex-col cursor-pointer" onClick={() => setShowVerifyModal(true)}>
            <CardHeader className="pb-3 flex-1">
              <CardTitle className="flex items-center gap-2 text-base">
                <BadgeCheck className="h-4 w-4 text-primary" />Verify Certificate
              </CardTitle>
              <CardDescription>Submit a certificate to an issuer for verification.</CardDescription>
            </CardHeader>
            <CardContent>
              <Button className="w-full justify-between" onClick={(e) => { e.stopPropagation(); setShowVerifyModal(true); }}>
                Open <ArrowRight className="h-4 w-4" />
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <BadgeCheck className="h-4 w-4 text-primary" />My Verifications
              </CardTitle>
              <CardDescription>Track your certificate verification requests.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {verificationsLoading && <Skeleton className="h-20 w-full" />}
              {!verificationsLoading && !myVerifications.length && (
                <p className="text-sm text-muted-foreground text-center py-6">No verifications yet. Click "Open" above to submit one.</p>
              )}
              {myVerifications.map((v) => {
                const cfg = VER_STATUS[v.status];
                const Icon = cfg.icon;
                const isPending = v.status === "SENT" || v.status === "PENDING";
                return (
                  <div key={v.verification_id} className="rounded-md border border-border p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium truncate">{v.issuer_email}</p>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge variant={cfg.variant} className="text-xs gap-1">
                          <Icon className="h-3 w-3" />{cfg.label}
                        </Badge>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-xs gap-1 text-muted-foreground hover:text-foreground"
                          onClick={async () => {
                            try {
                              if (v.asset_id) {
                                const { share_link } = await certificatesApi.generateShareLink(v.asset_id);
                                window.open(share_link, "_blank");
                              } else {
                                navigate("/holder/certificates");
                              }
                            } catch { toast.error("Could not load certificate link"); }
                          }}
                        >
                          <ExternalLink className="h-3 w-3" /> View
                        </Button>
                      </div>
                    </div>
                    {v.description && <p className="text-xs text-muted-foreground line-clamp-2">{v.description}</p>}
                    <p className="text-xs text-muted-foreground">{new Date(v.created_at).toLocaleDateString()}</p>
                    {isPending && (
                      <div className="flex items-center gap-2 pt-1 flex-wrap">
                        <Button variant="outline" size="sm" className="h-7 px-2 text-xs" onClick={() => remindVerification(v.verification_id)}>Remind</Button>
                        <Button variant="outline" size="sm" className="h-7 px-2 text-xs" onClick={() => withdrawVerification(v.verification_id)}>Withdraw</Button>
                        <Button variant="outline" size="sm" className="h-7 px-2 text-xs" onClick={() => setEditVerification(v)}>Edit</Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      </div>

      {showRequestModal && (
        <RequestModal user={user} onClose={() => setShowRequestModal(false)}
          onSubmitted={(req) => { setMyRequests((prev) => [req, ...prev]); setShowRequestModal(false); }} />
      )}
      {showVerifyModal && (
        <VerifyModal user={user} onClose={() => setShowVerifyModal(false)}
          onSubmitted={(ver) => { setMyVerifications((prev) => [ver, ...prev]); setShowVerifyModal(false); }} />
      )}
      {editRequest && (
        <EditDescriptionModal current={editRequest.description} onClose={() => setEditRequest(null)}
          onSave={(desc) => saveRequestEdit(editRequest.request_id, desc)} />
      )}
      {editVerification && (
        <EditDescriptionModal current={editVerification.description || ""} onClose={() => setEditVerification(null)}
          onSave={(desc) => saveVerificationEdit(editVerification.verification_id, desc)} />
      )}
    </div>
  );
}

// ─── Request Certificate Modal ────────────────────────────────────────────────

function RequestModal({ user, onClose, onSubmitted }: { user: any; onClose: () => void; onSubmitted: (req: CertificateRequest) => void }) {
  const [form, setForm] = useState({ requester_fullname: user?.full_name || "", issuer_email: "", description: "" });
  const [loading, setLoading] = useState(false);
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((p) => ({ ...p, [e.target.name]: e.target.value }));

  return (
    <Modal title="Request a Certificate" onClose={onClose}>
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label>Your Full Name</Label>
          <Input name="requester_fullname" value={form.requester_fullname} onChange={handleChange} placeholder="Jane Doe" />
        </div>
        <div className="space-y-1.5">
          <Label>Issuer Email</Label>
          <Input name="issuer_email" type="email" value={form.issuer_email} onChange={handleChange} placeholder="issuer@organization.com" />
          <p className="text-xs text-muted-foreground">Email of the person who should issue the certificate.</p>
        </div>
        <div className="space-y-1.5">
          <Label>Description / Reason</Label>
          <Textarea name="description" value={form.description} onChange={handleChange} placeholder="Describe what certificate you need..." rows={3} />
        </div>
        <Button className="w-full justify-between" disabled={loading}
          onClick={async () => {
            if (!form.issuer_email || !form.description || !form.requester_fullname) { toast.error("Please fill in all fields."); return; }
            setLoading(true);
            try {
              const result = await apiPost("/requests", { requester_fullname: form.requester_fullname, requester_email: user?.email || "", issuer_email: form.issuer_email, description: form.description });
              toast.success("Certificate request sent!");
              onSubmitted(result);
            } catch (err: any) { toast.error(err.message || "Something went wrong."); }
            finally { setLoading(false); }
          }}>
          {loading ? "Sending..." : "Send Request"} <Send className="h-4 w-4" />
        </Button>
      </div>
    </Modal>
  );
}

// ─── Verify Certificate Modal ─────────────────────────────────────────────────

function VerifyModal({ user, onClose, onSubmitted }: { user: any; onClose: () => void; onSubmitted: (ver: Verification) => void }) {
  const { address } = useAccount();
  const [form, setForm] = useState({ requester_fullname: user?.full_name || "", issuer_email: "", description: "" });
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState("");
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((p) => ({ ...p, [e.target.name]: e.target.value }));

  return (
    <Modal title="Request Certificate Verification" onClose={onClose}>
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label>Your Full Name</Label>
          <Input name="requester_fullname" value={form.requester_fullname} onChange={handleChange} placeholder="Jane Doe" />
        </div>
        <div className="space-y-1.5">
          <Label>Issuer Email</Label>
          <Input name="issuer_email" type="email" value={form.issuer_email} onChange={handleChange} placeholder="issuer@organization.com" />
          <p className="text-xs text-muted-foreground">Email of the issuer who should verify your certificate.</p>
        </div>
        <div className="space-y-1.5">
          <Label>Description</Label>
          <Textarea name="description" value={form.description} onChange={handleChange} placeholder="Describe the certificate you want verified..." rows={2} />
        </div>
        <div className="space-y-1.5">
          <Label>Certificate File</Label>
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f) setFile(f); }}
            className={`flex flex-col items-center justify-center rounded-md border-2 border-dashed p-6 text-center transition cursor-pointer ${dragging ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}`}
            onClick={() => document.getElementById("verify-file-input")?.click()}
          >
            {file ? (
              <div className="space-y-1">
                <p className="text-sm font-medium text-primary">{file.name}</p>
                <p className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(1)} KB</p>
                <button className="text-xs text-destructive underline" onClick={(e) => { e.stopPropagation(); setFile(null); }}>Remove</button>
              </div>
            ) : (
              <>
                <FilePlus2 className="h-6 w-6 text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">Drag & drop your certificate here or <span className="text-primary underline">browse</span></p>
                <p className="text-xs text-muted-foreground mt-1">PDF, PNG, JPG supported</p>
              </>
            )}
            <input id="verify-file-input" type="file" accept=".pdf,.png,.jpg,.jpeg" className="hidden"
              onChange={(e) => { if (e.target.files?.[0]) setFile(e.target.files[0]); }} />
          </div>
        </div>
        <Button className="w-full justify-between" disabled={loading}
          onClick={async () => {
            if (!form.issuer_email || !form.requester_fullname || !form.description) { toast.error("All fields are required."); return; }
            if (!file) { toast.error("Please attach a certificate file."); return; }
            setLoading(true);
            let assetId: string | null = null;
            try {
              setLoadingStep("Hashing file...");
              const buf = await file.arrayBuffer();
              const digest = await crypto.subtle.digest("SHA-256", buf);
              const contentHash = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
              setLoadingStep("Uploading certificate...");
              const uploadRes = await certificatesApi.uploadEncryptedAsset(new Blob([buf], { type: file.type }), {
  title: file.name, type: file.type, content_hash: contentHash,
  wallet_address: address || user?.wallet_address || "",
  recipient_email: user?.email || "",
  skip_ready_email: 'true',  // ← non-issuer upload, don't send certificate ready email
});
              assetId = uploadRes.asset?.asset_id ?? null;
              if (assetId) { setLoadingStep("Generating share link..."); await certificatesApi.generateShareLink(assetId); }
              setLoadingStep("Sending verification request...");
              const result = await apiPost("/verifications", {
                issuer_email: form.issuer_email, requester_email: user?.email || "",
                requester_fullname: form.requester_fullname, description: form.description, asset_id: assetId,
              });
              toast.success("Verification request sent!");
              onSubmitted(result);
            } catch (err: any) { toast.error(err.message || "Something went wrong."); }
            finally { setLoading(false); setLoadingStep(""); }
          }}>
          {loading ? loadingStep || "Processing..." : "Send Verification Request"} <BadgeCheck className="h-4 w-4" />
        </Button>
      </div>
    </Modal>
  );
}