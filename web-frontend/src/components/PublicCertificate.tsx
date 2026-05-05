import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useConnect, useSignMessage } from "wagmi";
import { useWalletAccount } from "@/hooks/useWalletAccount";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, AlertCircle, Copy, Check, Lock, ShieldCheck } from "lucide-react";
import { decryptStoredFile } from "@/lib/decryption";
import { API_BASE_URL } from "@/lib/apiConfig";

const REQUEST_TIMEOUT_MS = 10000;
const FILE_FETCH_TIMEOUT_MS = 90000;

function shortToken(value: string | null | undefined): string {
  if (!value) return "n/a";
  if (value.length <= 12) return value;
  return `${value.slice(0, 6)}...${value.slice(-4)}`;
}

function nowMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs = REQUEST_TIMEOUT_MS,
  label = "request",
): Promise<Response> {
  const startedAt = nowMs();
  const url = String(input);
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
  console.log("[PublicCertificate] -> fetch:start", { label, method: init.method || "GET", timeoutMs, url });
  try {
    const response = await fetch(input, { ...init, signal: controller.signal });
    console.log("[PublicCertificate] <- fetch:end", { label, ok: response.ok, status: response.status, durationMs: Math.round(nowMs() - startedAt), url });
    return response;
  } catch (error) {
    console.error("[PublicCertificate] xx fetch:error", { label, durationMs: Math.round(nowMs() - startedAt), url, error });
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
}

function toErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

interface Certificate {
  asset_id: string;
  title: string;
  encrypted_cid: string;
  created_at: string;
  type: string | null;
  share_token: string;
  share_link: string;
  requires_wallet_unwrap: boolean;
  chain_verification: {
    commitment_hash: string;
    valid: boolean;
    certificate_id: string | null;
    checked_at: string;
  };
}

interface ChallengeResponse {
  nonce: string;
  message: string;
  expiresAt: string;
}

interface UnwrapResponse {
  wrapped_key: string;
}

export default function PublicCertificate() {
  const { shareToken, id } = useParams();
  const resolvedShareToken = shareToken ?? id;
  const { address } = useWalletAccount();
  const { connectors, connectAsync } = useConnect();
  const { signMessageAsync } = useSignMessage();

  const [certificate, setCertificate] = useState<Certificate | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [certificateUrl, setCertificateUrl] = useState<string | null>(null);
  const [encryptedBytes, setEncryptedBytes] = useState<ArrayBuffer | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;
    let objectUrl: string | null = null;

    const load = async () => {
      console.log("[PublicCertificate] load:start", { shareToken: shortToken(resolvedShareToken) });
      if (!resolvedShareToken) {
        if (isActive) { setError("Invalid share link"); setLoading(false); }
        console.warn("[PublicCertificate] load:invalid-share-token");
        return;
      }

      try {
        const certRes = await fetchWithTimeout(
          `${API_BASE_URL}/certificates/public/${resolvedShareToken}`,
          {}, REQUEST_TIMEOUT_MS, "public-certificate",
        );
        if (!certRes.ok) {
          if (isActive) { setError("Certificate not found or invalid share link"); setLoading(false); }
          console.warn("[PublicCertificate] load:public-certificate-not-ok", { status: certRes.status });
          return;
        }

        const certData = (await certRes.json()) as Certificate;
        console.log("[PublicCertificate] load:public-certificate-payload", {
          assetId: certData.asset_id, title: certData.title,
          shareToken: shortToken(certData.share_token),
          requiresWalletUnwrap: certData.requires_wallet_unwrap,
          chainValid: certData.chain_verification?.valid,
          certificateId: certData.chain_verification?.certificate_id,
          cid: shortToken(certData.encrypted_cid),
        });

        if (!certData.chain_verification?.valid) {
          if (isActive) { setError("Certificate failed on-chain verification"); setLoading(false); }
          console.warn("[PublicCertificate] load:chain-verification-failed", { commitmentHash: certData.chain_verification?.commitment_hash });
          return;
        }
        if (!isActive) return;
        setCertificate(certData);

        const fileRes = await fetchWithTimeout(
          `${API_BASE_URL}/certificates/view/${certData.share_token}`,
          {}, FILE_FETCH_TIMEOUT_MS, "certificate-bytes",
        );
        if (!fileRes.ok) throw new Error("Failed to fetch certificate bytes");

        const bytes = await fileRes.arrayBuffer();
        console.log("[PublicCertificate] load:certificate-bytes-received", { byteLength: bytes.byteLength, requiresWalletUnwrap: certData.requires_wallet_unwrap });
        if (!isActive) return;
        setEncryptedBytes(bytes);

        if (!certData.requires_wallet_unwrap) {
          const mimeType = certData.type || "application/pdf";
          objectUrl = URL.createObjectURL(new Blob([bytes], { type: mimeType }));
          setCertificateUrl(objectUrl);
          console.log("[PublicCertificate] load:certificate-url-created", { mimeType });
        }
      } catch (err: unknown) {
        if (!isActive) return;
        console.error("Failed to load certificate:", err);
        if (err instanceof DOMException && err.name === "AbortError") {
          setError("Certificate request timed out. Please try again.");
        } else {
          setError("Failed to load certificate");
        }
      } finally {
        if (isActive) { setLoading(false); console.log("[PublicCertificate] load:done"); }
      }
    };

    load();

    return () => {
      isActive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [resolvedShareToken]);

  useEffect(() => {
    return () => { if (certificateUrl) URL.revokeObjectURL(certificateUrl); };
  }, [certificateUrl]);

  const ensureWalletConnected = useCallback(async (): Promise<string> => {
    if (address) return address;
    if (!connectors.length) throw new Error("No wallet connector available");
    const preferredConnector = connectors.find((c) => c.id === "injected") || connectors[0];
    console.log("[PublicCertificate] wallet:connect:start", { hasAddress: !!address, connectorCount: connectors.length, preferredConnector: preferredConnector?.id });
    try {
      const result = await connectAsync({ connector: preferredConnector });
      const connectedAddress = result.accounts[0];
      if (!connectedAddress) throw new Error("Failed to connect wallet");
      console.log("[PublicCertificate] wallet:connect:success", { address: connectedAddress });
      return connectedAddress;
    } catch (err: unknown) {
      const message = toErrorMessage(err, "").toLowerCase();
      if (message.includes("already connected") && address) {
        console.log("[PublicCertificate] wallet:already-connected", { address });
        return address;
      }
      console.error("[PublicCertificate] wallet:connect:error", { err });
      throw err;
    }
  }, [address, connectAsync, connectors]);

  const unlockAndDecrypt = useCallback(async () => {
    if (!certificate || !encryptedBytes) return;
    setUnlocking(true);
    setUnlockError(null);

    try {
      const walletAddress = (await ensureWalletConnected()).toLowerCase();
      console.log("[PublicCertificate] unlock:start", { walletAddress, shareToken: shortToken(certificate.share_token) });

      const challengeRes = await fetchWithTimeout(
        `${API_BASE_URL}/certificates/public/${certificate.share_token}/challenge`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ walletAddress }) },
        REQUEST_TIMEOUT_MS, "unwrap-challenge",
      );
      if (!challengeRes.ok) {
        const errorData = await challengeRes.json().catch(() => ({}));
        throw new Error(errorData.message || "Failed to request key access challenge");
      }
      const challenge = (await challengeRes.json()) as ChallengeResponse;
      console.log("[PublicCertificate] unlock:challenge-issued", { expiresAt: challenge.expiresAt });

      const signature = await signMessageAsync({ account: walletAddress as `0x${string}`, message: challenge.message });
      console.log("[PublicCertificate] unlock:message-signed");

      const unwrapRes = await fetchWithTimeout(
        `${API_BASE_URL}/certificates/public/${certificate.share_token}/unwrap-key`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ walletAddress, nonce: challenge.nonce, signature }) },
        REQUEST_TIMEOUT_MS, "unwrap-key",
      );
      if (!unwrapRes.ok) {
        const errorData = await unwrapRes.json().catch(() => ({}));
        throw new Error(errorData.message || "Key unwrap denied");
      }
      const unwrapData = (await unwrapRes.json()) as UnwrapResponse;
      console.log("[PublicCertificate] unlock:key-unwrapped", { wrappedKeyLength: unwrapData.wrapped_key?.length || 0 });

      const plaintext = await decryptStoredFile(encryptedBytes, unwrapData.wrapped_key);
      console.log("[PublicCertificate] unlock:decrypt-success", { plaintextBytes: plaintext.byteLength });

      const mimeType = certificate.type || "application/pdf";
      const objectUrl = URL.createObjectURL(new Blob([plaintext], { type: mimeType }));
      setCertificateUrl((previous) => { if (previous) URL.revokeObjectURL(previous); return objectUrl; });
    } catch (err: unknown) {
      console.error("Failed to unlock certificate:", err);
      if (err instanceof DOMException && err.name === "AbortError") {
        setUnlockError("Unlock request timed out. Please retry.");
      } else {
        setUnlockError(toErrorMessage(err, "Failed to unlock certificate"));
      }
    } finally {
      setUnlocking(false);
      console.log("[PublicCertificate] unlock:done");
    }
  }, [certificate, encryptedBytes, ensureWalletConnected, signMessageAsync]);

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <Loader2 className="animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <Card className="max-w-md border-red-300">
          <CardContent className="pt-6">
            <div className="flex gap-3">
              <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <h2 className="font-semibold text-red-900">Error</h2>
                <p className="text-sm text-red-700 mt-1">{error}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!certificate) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <p className="text-gray-500">Certificate not found</p>
      </div>
    );
  }

  const copyShareLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-[#0B0F19] bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCI+PHBhdGggZD0iTTAgMGg0MHY0MEgweiIgZmlsbD0ibm9uZSIvPjxwYXRoIGQ9Ik0wIDBoNDB2NDBIMHoiIGZpbGw9Im5vbmUiIHN0cm9rZT0icmdiYSgyNTUsMjU1LDI1NSwwLjAyKSIvPjwvc3ZnPg==')] py-12 text-slate-200">
      <div className="container mx-auto mb-8 max-w-5xl px-4">

        {/* Header Section */}
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-500/10 border border-blue-500/20 rounded-full mb-4">
              <ShieldCheck className="h-4 w-4 text-blue-400" />
              <span className="text-xs font-medium text-blue-300 tracking-wide uppercase">On-chain verified before display</span>
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight text-white">{certificate.title}</h1>
            <p className="text-slate-400 mt-2 font-mono text-sm">
              Issued: {new Date(certificate.created_at).toLocaleDateString()}
            </p>
          </div>
          <button
            onClick={copyShareLink}
            className="flex items-center justify-center gap-2 shrink-0 bg-slate-800/50 border border-slate-700 hover:bg-slate-700 hover:text-white text-slate-300 h-10 px-4 rounded-md font-medium text-sm transition-colors"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copied Link" : "Share Credential"}
          </button>
        </div>

        {/* Blockchain Evidence Panel */}
        <div className="grid md:grid-cols-2 gap-4 mb-8">
          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-5 backdrop-blur-sm">
            <div className="flex items-center gap-2 font-semibold text-emerald-400 mb-4">
              <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.6)]" />
              Authentic Blockchain Record
            </div>
            <div className="space-y-3">
              <div>
                <span className="text-emerald-500/60 text-[10px] uppercase font-bold tracking-wider block mb-0.5">Certificate ID</span>
                <span className="font-mono text-sm text-emerald-100">{certificate.chain_verification.certificate_id || "PENDING"}</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-5 backdrop-blur-sm">
            <div className="space-y-3 h-full flex flex-col justify-center">
              <div>
                <span className="text-indigo-400/60 text-[10px] uppercase font-bold tracking-wider block mb-0.5">Commitment Hash (SHA-256)</span>
                <span className="font-mono text-[13px] text-indigo-100 break-all leading-relaxed">
                  {certificate.chain_verification.commitment_hash}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Document Viewer */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 overflow-hidden shadow-2xl backdrop-blur-sm relative">
          <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-blue-500/50 to-transparent" />

          {certificateUrl ? (
            <div className="w-full bg-[#0B0F19]">
              <div className="relative w-full overflow-hidden" style={{ paddingBottom: '70%' }}>
                <iframe
                  src={certificateUrl}
                  title={certificate.title}
                  className="absolute inset-0 w-full h-full border-0"
                />
              </div>
            </div>
          ) : (
            <div className="p-12 flex flex-col items-center justify-center text-center space-y-6 min-h-[500px]">
              <div className="relative">
                <div className="absolute -inset-4 bg-amber-500/20 blur-xl rounded-full" />
                <div className="h-16 w-16 rounded-2xl bg-slate-800 border border-amber-500/30 flex items-center justify-center text-amber-400 relative z-10 shadow-lg">
                  <Lock className="h-8 w-8" />
                </div>
              </div>
              <div className="max-w-md">
                <h4 className="font-semibold text-xl text-white mb-2">Encrypted Vault Document</h4>
                <p className="text-slate-400 leading-relaxed text-sm">
                  This credential is mathematically locked. Connect with an authorized wallet and cryptographically sign the challenge to unwrap the decryption key.
                </p>
              </div>

              {unlockError ? <p className="text-sm text-red-400 bg-red-400/10 px-4 py-2 rounded-lg border border-red-400/20">{unlockError}</p> : null}

              <button
                onClick={unlockAndDecrypt}
                disabled={unlocking || !encryptedBytes}
                className="mt-4 flex items-center justify-center gap-3 px-8 bg-amber-500 hover:bg-amber-600 text-slate-900 font-bold tracking-wide h-12 rounded-md transition-colors disabled:opacity-50"
              >
                {unlocking ? (
                  <><Loader2 className="h-5 w-5 animate-spin" />Unwrapping Key...</>
                ) : (
                  "Connect Wallet to Decrypt"
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}