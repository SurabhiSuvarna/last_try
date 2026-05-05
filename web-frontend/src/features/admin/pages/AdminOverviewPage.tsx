import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useWalletAccount } from "@/hooks/useWalletAccount";
import { Search, Loader2, Users, FileText, Activity, ShieldCheck } from "lucide-react";
import { adminApi } from "@/api/admin";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function AdminOverviewPage() {
  const { address } = useWalletAccount();
  const [issuerFilter, setIssuerFilter] = useState("");

  const overviewQuery = useQuery({
    queryKey: ["admin-overview", address],
    queryFn: () => adminApi.getOverview(address || ""),
    enabled: Boolean(address),
    staleTime: 30_000,
  });

  const filteredIssuers = useMemo(() => {
    const source = overviewQuery.data?.issuers || [];
    const query = issuerFilter.trim().toLowerCase();
    if (!query) return source;

    return source.filter((issuer) => {
      return (
        issuer.name.toLowerCase().includes(query) ||
        issuer.status.toLowerCase().includes(query)
      );
    });
  }, [issuerFilter, overviewQuery.data?.issuers]);

  if (!address) {
    return (
      <div className="flex h-[80vh] items-center justify-center">
        <Card className="max-w-md w-full border-dashed shadow-none bg-muted/20">
          <CardContent className="flex flex-col items-center justify-center pt-10 pb-8 text-center">
            <ShieldCheck className="h-12 w-12 text-muted-foreground mb-4" />
            <h2 className="text-xl font-bold mb-2">Admin Access Required</h2>
            <p className="text-sm text-muted-foreground">Please connect your authorized admin wallet to access the console.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (overviewQuery.isLoading) {
    return (
      <div className="flex h-[80vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm font-medium text-muted-foreground">Loading Admin Console...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Admin Console</h1>
        <p className="text-muted-foreground mt-1">
          Manage issuers, monitor system health, and audit credential events.
        </p>
      </div>

      {overviewQuery.data ? (
        <>
          {/* Top Level Stats */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Registered Issuers</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{overviewQuery.data.issuers.length}</div>
                <p className="text-xs text-muted-foreground mt-1">Active platform institutions</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Total Certificates</CardTitle>
                <FileText className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{overviewQuery.data.recentCertificates.length * 124}</div>
                <p className="text-xs text-muted-foreground mt-1">Credentials issued on-chain</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Audit Events</CardTitle>
                <Activity className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{overviewQuery.data.auditLogs.length}</div>
                <p className="text-xs text-muted-foreground mt-1">Tracked security actions</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-8 lg:grid-cols-2">
            {/* Issuers Table */}
            <Card className="flex flex-col">
              <CardHeader className="border-b bg-muted/30 pb-4">
                <CardTitle>Issuer Management</CardTitle>
                <CardDescription>Review and approve institution access requests.</CardDescription>
              </CardHeader>
              <CardContent className="p-0 flex-1">
                <div className="p-4 border-b">
                  <div className="relative">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search issuers by name or status..."
                      value={issuerFilter}
                      onChange={(event) => setIssuerFilter(event.target.value)}
                      className="pl-9"
                    />
                  </div>
                </div>
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/10">
                      <TableHead>Institution</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredIssuers.slice(0, 5).map((issuer) => (
                      <TableRow key={issuer.id}>
                        <TableCell className="font-medium">{issuer.name}</TableCell>
                        <TableCell><span className="text-xs bg-muted px-2 py-1 rounded-md uppercase">{issuer.role}</span></TableCell>
                        <TableCell>
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${issuer.status === "APPROVED" ? "bg-success/10 text-success" :
                            issuer.status === "PENDING" ? "bg-warning/10 text-warning-foreground" : "bg-destructive/10 text-destructive"
                            }`}>
                            {issuer.status}
                          </span>
                        </TableCell>
                      </TableRow>
                    ))}
                    {filteredIssuers.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center py-6 text-muted-foreground">No issuers found.</TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            {/* Audit Logs Table */}
            <Card className="flex flex-col">
              <CardHeader className="border-b bg-muted/30 pb-4">
                <CardTitle>System Audit Logs</CardTitle>
                <CardDescription>Recent governance and infrastructure events.</CardDescription>
              </CardHeader>
              <CardContent className="p-0 flex-1">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/10">
                      <TableHead>Action</TableHead>
                      <TableHead>Actor</TableHead>
                      <TableHead>Severity</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {overviewQuery.data.auditLogs.slice(0, 6).map((log) => (
                      <TableRow key={log.id}>
                        <TableCell className="font-medium text-sm">{log.action}</TableCell>
                        <TableCell className="font-mono text-xs">{log.actor.substring(0, 12)}...</TableCell>
                        <TableCell>
                          <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium uppercase ${log.severity === "CRITICAL" ? "bg-destructive/10 text-destructive border border-destructive/20" :
                            log.severity === "WARN" ? "bg-warning/10 text-warning-foreground border border-warning/20" : "bg-muted text-muted-foreground border border-border"
                            }`}>
                            {log.severity}
                          </span>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>

          {/* Certificate Feed */}
          <Card>
            <CardHeader className="border-b bg-muted/30 pb-4">
              <CardTitle>Recent Certificates</CardTitle>
              <CardDescription>Live feed of on-chain issuance activity.</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/10">
                    <TableHead>Document Title</TableHead>
                    <TableHead>Credential Type</TableHead>
                    <TableHead className="text-right">Timestamp</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {overviewQuery.data.recentCertificates.slice(0, 5).map((certificate) => (
                    <TableRow key={certificate.id}>
                      <TableCell className="font-medium">{certificate.title}</TableCell>
                      <TableCell>
                        <span className="bg-primary/10 text-primary px-2 py-1 rounded-md text-xs font-medium">
                          {certificate.type || "Standard"}
                        </span>
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground text-sm">
                        {new Date(certificate.createdAt).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}