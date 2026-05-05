import { Link } from "react-router-dom";
import { ArrowRight, FilePlus2, Upload, BadgeCheck, Shield, Bot, FileText, Bell } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { WalletStatusBanner } from "@/features/wallet/components/WalletStatusBanner";
import { useAuthSession } from "@/features/auth/hooks/useAuthSession";
import { usePlatformHealth } from "@/features/auth/hooks/usePlatformHealth";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useWalletAccount } from "@/hooks/useWalletAccount";
import { useCertificates } from "@/hooks/useCertificates";
import { EmptyState } from "@/components/ui/empty-state";
import { useEffect, useState } from "react";
import { docRequestApi } from "@/services/docRequest.api";
import { AiInsightsPanel } from "@/components/AiInsightsPanel";
import { OrgAiInsightsPanel } from "@/components/OrgAiInsightsPanel";

const QUICK_ACTIONS = {
  ISSUER: [
    { title: "Create Certificate", description: "Draft and register a certificate commitment", href: "/issuer/create", icon: FilePlus2 },
    { title: "Upload Certificate", description: "Encrypt and issue an existing file", href: "/issuer/upload", icon: Upload },
    { title: "Document Requests", description: "Track fulfillment progress of your templates", href: "/org/doc-requests", icon: FileText },
    { title: "AI Request Agent", description: "Let AI parse your requirements and send invites", href: "/org/doc-requests/agent", icon: Bot },
    { title: "Certificate Requests", description: "View incoming certificate requests from holders", href: "/issuer/certificate-requests", icon: Bell },
    { title: "Verify Documents", description: "AI agent analyzes candidate documents against requirements", href: "/issuer/verify-documents", icon: BadgeCheck },
  ],
  VERIFIER: [
    { title: "Verify Certificate", description: "Validate certificates by token or ID", href: "/verify", icon: BadgeCheck },
  ],
  HOLDER: [
    { title: "My Certificates", description: "View certificates shared with your wallet", href: "/holder/certificates", icon: Shield },
    { title: "Direct Share", description: "Share selected documents via temporary link/email", href: "/doc-requests/share", icon: FileText },
    { title: "Organization Requests", description: "Respond to document requests sent by organizations", href: "/doc-requests", icon: Bell },
    { title: "Request / Verify Certificate", description: "Request a certificate from an issuer or submit one for verification.", href: "/requests/new", icon: FilePlus2 },
    { title: "Verify Certificate", description: "Check certificate validity instantly", href: "/verify", icon: BadgeCheck },
  ],
  ORGANIZATION: [
    { title: "Document Requests", description: "Create and track organization document requests", href: "/org/doc-requests", icon: FileText },
    { title: "AI Request Agent", description: "Use AI to parse requirements and send invites", href: "/org/doc-requests/agent", icon: Bot },
  ],
  ADMIN: [
    { title: "Admin Console", description: "Manage roles, security, and incidents", href: "/admin", icon: Shield },
    { title: "Issuer Workbench", description: "Issue and upload from admin context", href: "/issuer/create", icon: FilePlus2 },
  ],
} as const;

export default function DashboardHomePage() {
  const { user, role } = useAuthSession();
  const currentRole = role;
  const actions = currentRole ? (QUICK_ACTIONS as any)[currentRole] ?? [] : [];
  const healthQuery = usePlatformHealth();
  const { address } = useWalletAccount();
  const certificatesQuery = useCertificates(address);
  const [pendingCount, setPendingCount] = useState(0);
  const [aiOpen, setAiOpen] = useState(false);

  useEffect(() => {
    if (!currentRole || currentRole === 'ISSUER' || currentRole === 'ORGANIZATION') return;
    docRequestApi
      .listMyInvites()
      .then((invites) => setPendingCount(invites.filter((i) => i.status === 'PENDING').length))
      .catch(() => {});
  }, [currentRole]);

  const recentCertificates = certificatesQuery.data?.slice(0, 5) || [];
  const verificationRequests = [
    { id: "vr-1", status: "Pending", subject: "University transcript verification" },
    { id: "vr-2", status: "Resolved", subject: "Issuer claim review" },
  ];
  const activityFeed = [
    "Certificate commitment registered",
    "Wallet connected to dashboard session",
    "Share link generated for external verifier",
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Welcome back{user?.full_name ? `, ${user.full_name}` : ""}. Role: {currentRole ?? "UNASSIGNED"}
          </p>
        </div>

        {(currentRole === 'HOLDER' || currentRole === 'ISSUER' || currentRole === 'ORGANIZATION') && (
          <Button variant="outline" size="sm" onClick={() => setAiOpen(true)} className="flex items-center gap-2">
            <Bot className="h-4 w-4" />
            AI Insights
          </Button>
        )}
      </div>

      <WalletStatusBanner />

      {pendingCount > 0 && (
        <Card className="border-amber-500/40 bg-amber-500/5">
          <CardContent className="flex items-center justify-between pt-4 pb-4">
            <div className="flex items-center gap-3">
              <Bell className="h-5 w-5 text-amber-500" />
              <div>
                <p className="text-sm font-medium">You have {pendingCount} pending document request{pendingCount !== 1 ? 's' : ''}</p>
                <p className="text-xs text-muted-foreground">An organization has requested documents from you.</p>
              </div>
            </div>
            <Button asChild size="sm" variant="outline"><Link to="/doc-requests">View Requests</Link></Button>
          </CardContent>
        </Card>
      )}

      {healthQuery.isLoading ? <Skeleton className="h-20 w-full" /> : null}
      {healthQuery.isError ? <ErrorState message="Backend or IPFS health check is unavailable." onRetry={() => healthQuery.refetch()} /> : null}
      {healthQuery.data ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Platform Health</CardTitle>
            <CardDescription>Realtime service availability</CardDescription>
          </CardHeader>
          <CardContent className="text-sm">
            IPFS connection:{" "}
            <span className={healthQuery.data.connected ? "text-success" : "text-warning"}>
              {healthQuery.data.connected ? "Connected" : "Disconnected"}
            </span>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 grid-cols-1 md:grid-cols-3 xl:grid-cols-6">
        {actions.map((action: any) => {
          const Icon = action.icon;
          return (
            <Card key={action.href} className="transition hover:border-primary/40 flex flex-col">
              <CardHeader className="pb-3 flex-1">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Icon className="h-4 w-4 text-primary" />
                  {action.title}
                </CardTitle>
                <CardDescription>{action.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <Button asChild className="w-full justify-between">
                  <Link to={action.href}>Open<ArrowRight className="h-4 w-4" /></Link>
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Issued Certificates</CardTitle>
            <CardDescription>Latest certificates in your workspace</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {certificatesQuery.isLoading ? <Skeleton className="h-12 w-full" /> : null}
            {certificatesQuery.isError ? <ErrorState message="Unable to load certificates." onRetry={() => certificatesQuery.refetch()} /> : null}
            {!certificatesQuery.isLoading && !recentCertificates.length ? (
              <EmptyState title="No certificates yet" description="Issue your first certificate from quick actions." />
            ) : null}
            {recentCertificates.map((certificate) => (
              <div key={certificate.asset_id} className="flex items-center justify-between rounded-md border border-border p-3">
                <div>
                  <p className="text-sm font-medium">{certificate.title}</p>
                  <p className="text-xs text-muted-foreground">{new Date(certificate.created_at).toLocaleString()}</p>
                </div>
                <Button variant="ghost" size="sm" asChild><Link to="/holder/certificates">View</Link></Button>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Verification Requests</CardTitle>
            <CardDescription>Operational queue snapshot</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {verificationRequests.map((request) => (
              <div key={request.id} className="rounded-md border border-border p-3">
                <p className="text-sm font-medium">{request.subject}</p>
                <p className="text-xs text-muted-foreground">{request.status}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Activity Feed</CardTitle>
          <CardDescription>Recent events across issuance and verification</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {activityFeed.map((entry) => (
            <div key={entry} className="rounded-md border border-border px-3 py-2 text-sm">{entry}</div>
          ))}
        </CardContent>
      </Card>

      {!actions.length ? (
        <Card>
          <CardContent className="pt-6 text-sm text-muted-foreground">
            Your account role is not configured yet. Contact admin support to assign a role.
          </CardContent>
        </Card>
      ) : null}

      {currentRole === 'HOLDER' && (
        <AiInsightsPanel
          open={aiOpen}
          onClose={() => setAiOpen(false)}
          email={user?.email}
          walletAddress={address}
        />
      )}

      {(currentRole === 'ISSUER' || currentRole === 'ORGANIZATION') && (
        <OrgAiInsightsPanel
          open={aiOpen}
          onClose={() => setAiOpen(false)}
        />
      )}
    </div>
  );
}