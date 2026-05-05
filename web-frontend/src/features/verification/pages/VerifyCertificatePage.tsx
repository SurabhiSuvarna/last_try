import { FormEvent, useState } from "react";
import { Search, ShieldCheck, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { certificatesApi } from "@/api/certificates";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Loader } from "@/components/ui/loader";
import { Input } from "@/components/ui/input";
import { isPotentialCertificateId, sanitizeText } from "@/lib/security";
import type { PublicCertificateRecord } from "@/features/certificates/types/certificate";

export default function VerifyCertificatePage() {
  const [certificateId, setCertificateId] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<PublicCertificateRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = sanitizeText(certificateId);
    if (!normalized) return;

    if (!isPotentialCertificateId(normalized)) {
      toast.error("Invalid certificate ID format. Must be a valid Certisure token.");
      return;
    }

    setBusy(true);
    setError(null);
    setResult(null);

    try {
      const response = await certificatesApi.fetchPublicCertificate(normalized);
      setResult(response);
    } catch (requestError) {
      const message = requestError instanceof Error ? requestError.message : "Unable to verify certificate.";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] px-4 py-12">
      <div className="w-full max-w-2xl space-y-8">
        <div className="text-center space-y-4 animate-fade-in">
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight flex items-center justify-center gap-4 text-white">
            <ShieldCheck className="h-12 w-12 text-primary drop-shadow-[0_0_15px_rgba(var(--primary),0.5)]" />
            Verify Certificate
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground font-medium">
            Instantly authenticate any Certisure credential on the blockchain.
          </p>
        </div>

        <Card variant="glass" className="shadow-2xl border-white/10 animate-fade-in" style={{ animationDelay: "100ms" }}>
          <CardContent className="pt-6">
            <form className="flex flex-col sm:flex-row gap-3" onSubmit={handleSubmit}>
              <Input
                className="flex-1 h-16 text-lg bg-background/50 backdrop-blur-sm border-white/10 rounded-2xl px-6 focus-visible:ring-primary/50"
                value={certificateId}
                onChange={(event) => setCertificateId(event.target.value)}
                placeholder="Enter certificate ID (e.g. cert_x8f1...)"
                autoComplete="off"
              />
              <Button type="submit" size="lg" className="h-16 px-10 rounded-2xl font-bold shadow-lg shadow-primary/20 hover:shadow-primary/40 transition-all text-lg" disabled={busy}>
                {busy ? <Loader className="h-5 w-5 mr-2 animate-spin" /> : <Search className="h-5 w-5 mr-2" />}
                {busy ? "Verifying..." : "Verify"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {error && (
          <Card className="border-destructive/50 bg-destructive/10">
            <CardContent className="pt-6 flex items-center gap-3 text-destructive">
              <XCircle className="h-6 w-6" />
              <p className="font-medium">{error}</p>
            </CardContent>
          </Card>
        )}

        {result && (
          <Card variant="glass" className={`shadow-2xl transition-all animate-fade-in ${result.chain_verification.valid ? "border-success/30" : "border-destructive/30"}`} style={{ animationDelay: "200ms" }}>
            <CardHeader className={`border-b border-white/5 ${result.chain_verification.valid ? "bg-success/5 text-success" : "bg-destructive/5 text-destructive"}`}>
              <CardTitle className="flex items-center gap-2 text-xl">
                {result.chain_verification.valid ? <CheckCircle2 className="h-6 w-6" /> : <XCircle className="h-6 w-6" />}
                {result.chain_verification.valid ? "Authentic Credential" : "Invalid Credential"}
              </CardTitle>
              <CardDescription className={result.chain_verification.valid ? "text-success/80" : "text-destructive/80"}>
                Blockchain signature validation completed.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-6 grid gap-6 sm:grid-cols-2">
              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground">Asset ID</p>
                <p className="font-mono text-sm break-all">{result.asset_id}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground">Issue Date</p>
                <p className="text-sm">{new Date(result.created_at).toLocaleString()}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground">Document Type</p>
                <p className="text-sm font-medium capitalize">{result.type || "Standard"}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground">Share Token</p>
                <p className="font-mono text-sm break-all">{result.share_token}</p>
              </div>
              <div className="sm:col-span-2 space-y-1 pt-4 border-t">
                <p className="text-sm font-medium text-muted-foreground">Cryptographic Commitment Hash</p>
                <p className="font-mono text-xs text-muted-foreground break-all bg-muted p-3 rounded-md border border-border">
                  {result.chain_verification.commitment_hash}
                </p>
              </div>
            </CardContent>
            {result.chain_verification.valid && (
              <CardFooter className="bg-muted/50 border-t py-4">
                <Button className="w-full" asChild>
                  <a href={`/certificates/${result.share_token}`}>View Full Certificate Details</a>
                </Button>
              </CardFooter>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
