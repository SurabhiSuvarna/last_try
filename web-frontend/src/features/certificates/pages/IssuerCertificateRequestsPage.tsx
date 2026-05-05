
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, XCircle, Bell, FilePlus2, Upload, BadgeCheck, ExternalLink } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { useAuthSession } from '@/features/auth/hooks/useAuthSession';
import { toast } from 'sonner';
import { API_BASE_URL } from '@/lib/apiConfig';
import { getAuthTokenFromStorage } from '@/services/sessionStorage';
import { certificatesApi } from '@/api/certificates';

// ─── Types ────────────────────────────────────────────────────────────────────

interface CertificateRequest {
  request_id: string;
  requester_fullname: string;
  requester_email: string;
  description: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  created_at: string;
}

interface Verification {
  verification_id: string;
  requester_email: string;
  requester_fullname: string | null;
  description: string | null;
  asset_id: string | null;
  status: 'SENT' | 'PENDING' | 'VERIFIED' | 'REJECTED';
  created_at: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function authHeaders() {
  const token = getAuthTokenFromStorage();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, { headers: authHeaders() });
  if (!res.ok) throw new Error('Failed to fetch');
  return res.json();
}

async function apiPatch(path: string, body: object) {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error('Failed to update');
  return res.json();
}

async function apiPost(path: string, body: object = {}) {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error('Failed');
  return res.json();
}

// ─── Status badges ────────────────────────────────────────────────────────────

const CERT_BADGE: Record<string, { label: string; variant: 'secondary' | 'outline' | 'destructive' }> = {
  PENDING: { label: 'Pending', variant: 'secondary' },
  APPROVED: { label: 'Approved', variant: 'outline' },
  REJECTED: { label: 'Rejected', variant: 'destructive' },
};

const VER_BADGE: Record<string, { label: string; variant: 'secondary' | 'outline' | 'destructive' }> = {
  SENT: { label: 'Sent', variant: 'secondary' },
  PENDING: { label: 'Pending', variant: 'secondary' },
  VERIFIED: { label: 'Verified', variant: 'outline' },
  REJECTED: { label: 'Rejected', variant: 'destructive' },
};

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function IssuerCertificateRequestsPage() {
  const { user } = useAuthSession();
  const navigate = useNavigate();

  const [certRequests, setCertRequests] = useState<CertificateRequest[]>([]);
  const [verifications, setVerifications] = useState<Verification[]>([]);
  const [certLoading, setCertLoading] = useState(true);
  const [verLoading, setVerLoading] = useState(true);
  const [certError, setCertError] = useState<string | null>(null);
  const [verError, setVerError] = useState<string | null>(null);
  const [updating, setUpdating] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.email) return;
    apiGet<CertificateRequest[]>(`/requests?issuer_email=${encodeURIComponent(user.email)}`)
      .then(setCertRequests)
      .catch((e) => setCertError(e.message))
      .finally(() => setCertLoading(false));

    apiGet<Verification[]>(`/verifications?issuer_email=${encodeURIComponent(user.email)}`)
      .then(setVerifications)
      .catch((e) => setVerError(e.message))
      .finally(() => setVerLoading(false));
  }, [user?.email]);

  // Certificate request actions
  const handleCertReject = async (requestId: string) => {
    setUpdating(requestId);
    try {
      const updated = await apiPatch(`/requests/${requestId}`, { status: 'REJECTED' });
      setCertRequests((prev) => prev.map((r) => r.request_id === requestId ? { ...r, status: updated.status } : r));
      toast.success('Request rejected.');
    } catch { toast.error('Failed to reject request.'); }
    finally { setUpdating(null); }
  };

  // Verification actions
  const handleVerStatus = async (verificationId: string, status: 'VERIFIED' | 'REJECTED') => {
    setUpdating(verificationId);
    try {
      const updated = await apiPatch(`/verifications/${verificationId}`, { status });
      setVerifications((prev) => prev.map((v) => v.verification_id === verificationId ? { ...v, status: updated.status } : v));
      toast.success(`Verification ${status.toLowerCase()}.`);
    } catch { toast.error('Failed to update verification.'); }
    finally { setUpdating(null); }
  };

  // ✅ View button — opens the actual certificate file
  const handleVerView = async (verification: Verification) => {
    await apiPost(`/verifications/${verification.verification_id}/view`).catch(() => {});
    setVerifications((prev) =>
      prev.map((v) =>
        v.verification_id === verification.verification_id && v.status === 'SENT'
          ? { ...v, status: 'PENDING' }
          : v
      )
    );

    if (verification.asset_id) {
      try {
        const { share_link } = await certificatesApi.generateShareLink(verification.asset_id);
        window.open(share_link, '_blank');
      } catch {
        toast.error('Could not load certificate link.');
      }
    } else {
      toast.info('No certificate file attached to this verification request.');
    }
  };

  const pendingCerts = certRequests.filter((r) => r.status === 'PENDING');
  const pastCerts = certRequests.filter((r) => r.status !== 'PENDING');
  const pendingVers = verifications.filter((v) => v.status === 'SENT' || v.status === 'PENDING');
  const pastVers = verifications.filter((v) => v.status === 'VERIFIED' || v.status === 'REJECTED');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Certificate Requests</h1>
          <p className="text-sm text-muted-foreground">
            Manage incoming certificate and verification requests from holders.
          </p>
        </div>
        <div className="flex gap-2">
          {pendingCerts.length > 0 && (
            <div className="flex items-center gap-2 rounded-md border border-amber-500/40 bg-amber-500/5 px-3 py-1.5">
              <Bell className="h-4 w-4 text-amber-500" />
              <span className="text-sm font-medium text-amber-500">{pendingCerts.length} cert pending</span>
            </div>
          )}
          {pendingVers.length > 0 && (
            <div className="flex items-center gap-2 rounded-md border border-blue-500/40 bg-blue-500/5 px-3 py-1.5">
              <BadgeCheck className="h-4 w-4 text-blue-500" />
              <span className="text-sm font-medium text-blue-500">{pendingVers.length} ver pending</span>
            </div>
          )}
        </div>
      </div>

      {/* Split layout */}
      <div className="grid gap-6 lg:grid-cols-2">

        {/* LEFT — Certificate Requests */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <FilePlus2 className="h-4 w-4 text-primary" />
                Certificate Requests
              </CardTitle>
              <CardDescription>Holders requesting you to issue a certificate.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {certLoading && <Skeleton className="h-24 w-full" />}
              {certError && <p className="text-sm text-destructive">{certError}</p>}
              {!certLoading && !certRequests.length && (
                <EmptyState title="No requests yet" description="Requests from holders will appear here." />
              )}

              {pendingCerts.length > 0 && (
                <div className="space-y-3">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Pending</p>
                  {pendingCerts.map((r) => (
                    <CertRequestCard
                      key={r.request_id}
                      request={r}
                      updating={updating}
                      onReject={() => handleCertReject(r.request_id)}
                      onCreate={() => navigate('/issuer/create', {
                        state: {
                          request_id: r.request_id,
                          requester_email: r.requester_email,
                          requester_fullname: r.requester_fullname,
                          // description passed so create flow pre-fills it
                          description: r.description,
                        },
                      })}
                      // ✅ FIX: pass description so upload flow has it for metadata
                      onUpload={() => navigate('/issuer/upload', {
                        state: {
                          request_id: r.request_id,
                          requester_email: r.requester_email,
                          requester_fullname: r.requester_fullname,
                          description: r.description,
                        },
                      })}
                    />
                  ))}
                </div>
              )}

              {pastCerts.length > 0 && (
                <div className="space-y-3">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Past</p>
                  {pastCerts.map((r) => (
                    <CertRequestCard
                      key={r.request_id}
                      request={r}
                      updating={updating}
                      onReject={() => handleCertReject(r.request_id)}
                      onCreate={() => navigate('/issuer/create', {
                        state: {
                          request_id: r.request_id,
                          requester_email: r.requester_email,
                          requester_fullname: r.requester_fullname,
                          description: r.description,
                        },
                      })}
                      onUpload={() => navigate('/issuer/upload', {
                        state: {
                          request_id: r.request_id,
                          requester_email: r.requester_email,
                          requester_fullname: r.requester_fullname,
                          description: r.description,
                        },
                      })}
                    />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* RIGHT — Verification Requests */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <BadgeCheck className="h-4 w-4 text-primary" />
                Verification Requests
              </CardTitle>
              <CardDescription>Holders requesting you to verify their certificates.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {verLoading && <Skeleton className="h-24 w-full" />}
              {verError && <p className="text-sm text-destructive">{verError}</p>}
              {!verLoading && !verifications.length && (
                <EmptyState title="No verifications yet" description="Verification requests will appear here." />
              )}

              {pendingVers.length > 0 && (
                <div className="space-y-3">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Pending</p>
                  {pendingVers.map((v) => (
                    <VerificationCard
                      key={v.verification_id}
                      verification={v}
                      updating={updating}
                      onView={() => handleVerView(v)}
                      onApprove={() => handleVerStatus(v.verification_id, 'VERIFIED')}
                      onReject={() => handleVerStatus(v.verification_id, 'REJECTED')}
                    />
                  ))}
                </div>
              )}

              {pastVers.length > 0 && (
                <div className="space-y-3">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Past</p>
                  {pastVers.map((v) => (
                    <VerificationCard
                      key={v.verification_id}
                      verification={v}
                      updating={updating}
                      onView={() => handleVerView(v)}
                      onApprove={() => handleVerStatus(v.verification_id, 'VERIFIED')}
                      onReject={() => handleVerStatus(v.verification_id, 'REJECTED')}
                    />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

// ─── Certificate Request Card ─────────────────────────────────────────────────

function CertRequestCard({ request, updating, onReject, onCreate, onUpload }: {
  request: CertificateRequest;
  updating: string | null;
  onReject: () => void;
  onCreate: () => void;
  onUpload: () => void;
}) {
  const badge = CERT_BADGE[request.status];
  const isPending = request.status === 'PENDING';
  const isUpdating = updating === request.request_id;

  return (
    <div className={`rounded-md border p-3 space-y-2 ${isPending ? 'border-amber-500/30' : 'border-border'}`}>
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium flex items-center gap-1.5">
          <FileText className="h-3.5 w-3.5 text-primary" />
          {request.requester_fullname}
        </p>
        <Badge variant={badge.variant} className="text-xs">{badge.label}</Badge>
      </div>
      <p className="text-xs text-muted-foreground">{request.description}</p>
      <p className="text-xs text-muted-foreground">{new Date(request.created_at).toLocaleDateString()}</p>

      {isPending && (
        <div className="flex gap-2 pt-1">
          <Button size="sm" variant="outline" className="flex-1 gap-1" onClick={onCreate} disabled={isUpdating}>
            <FilePlus2 className="h-3.5 w-3.5" /> Create
          </Button>
          <Button size="sm" variant="outline" className="flex-1 gap-1" onClick={onUpload} disabled={isUpdating}>
            <Upload className="h-3.5 w-3.5" /> Upload
          </Button>
          <Button size="sm" variant="destructive" className="flex-1 gap-1" onClick={onReject} disabled={isUpdating}>
            <XCircle className="h-3.5 w-3.5" /> Reject
          </Button>
        </div>
      )}
    </div>
  );
}

// ─── Verification Card ────────────────────────────────────────────────────────

function VerificationCard({ verification, updating, onView, onApprove, onReject }: {
  verification: Verification;
  updating: string | null;
  onView: () => void;
  onApprove: () => void;
  onReject: () => void;
}) {
  const badge = VER_BADGE[verification.status];
  const isPending = verification.status === 'SENT' || verification.status === 'PENDING';
  const isUpdating = updating === verification.verification_id;

  return (
    <div className={`rounded-md border p-3 space-y-2 ${isPending ? 'border-blue-500/30' : 'border-border'}`}>
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium flex items-center gap-1.5">
          <BadgeCheck className="h-3.5 w-3.5 text-primary" />
          {verification.requester_fullname || verification.requester_email}
        </p>
        <Badge variant={badge.variant} className="text-xs">{badge.label}</Badge>
      </div>
      {verification.description && (
        <p className="text-xs text-muted-foreground">{verification.description}</p>
      )}
      <p className="text-xs text-muted-foreground">{new Date(verification.created_at).toLocaleDateString()}</p>

      {isPending && (
        <div className="flex gap-2 pt-1">
          <Button
            size="sm"
            variant="outline"
            className="flex-1 gap-1"
            onClick={onView}
            disabled={isUpdating}
            title={verification.asset_id ? 'View certificate file' : 'No file attached'}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {verification.asset_id ? 'View' : 'No File'}
          </Button>
          <Button size="sm" variant="outline" className="flex-1 gap-1 text-green-500 border-green-500/40 hover:bg-green-500/10" onClick={onApprove} disabled={isUpdating}>
            <BadgeCheck className="h-3.5 w-3.5" /> Approve
          </Button>
          <Button size="sm" variant="destructive" className="flex-1 gap-1" onClick={onReject} disabled={isUpdating}>
            <XCircle className="h-3.5 w-3.5" /> Reject
          </Button>
        </div>
      )}

      {verification.status === 'VERIFIED' && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-green-500 flex items-center gap-1">
            <BadgeCheck className="h-3.5 w-3.5" /> Verified
          </p>
          {verification.asset_id && (
            <Button size="sm" variant="ghost" className="h-6 px-2 text-xs gap-1" onClick={onView}>
              <ExternalLink className="h-3 w-3" /> View
            </Button>
          )}
        </div>
      )}
      {verification.status === 'REJECTED' && (
        <p className="text-xs text-destructive flex items-center gap-1">
          <XCircle className="h-3.5 w-3.5" /> Rejected
        </p>
      )}
    </div>
  );
}