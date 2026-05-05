// import { useCallback, useEffect, useMemo, useState } from "react";
// import { useParams } from "react-router-dom";
// import { useConnect } from "wagmi";
// import { Loader2, AlertCircle, Copy, Check, Lock, ShieldCheck } from "lucide-react";
// import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
// import { Button } from "@/components/ui/button";
// import { decryptStoredFile } from "@/lib/decryption";
// import { useWalletAccount } from "@/hooks/useWalletAccount";
// import { useWalletSignMessage } from "@/hooks/useWalletSignMessage";
// import {
//   fetchCertificateBytes,
//   fetchPublicCertificate,
//   requestUnwrapChallenge,
//   shortToken,
//   unwrapCertificateKey,
// } from "@/features/certificates/services/publicCertificateService";
// import type { PublicCertificateRecord } from "@/features/certificates/types/certificate";

// function toErrorMessage(error: unknown, fallback: string): string {
//   if (error instanceof Error && error.message) {
//     return error.message;
//   }

//   return fallback;
// }

// export default function CertificateDetailsPage() {
//   const { shareToken, id } = useParams();
//   const resolvedShareToken = shareToken ?? id;

//   const { address } = useWalletAccount();
//   const { connectors, connectAsync } = useConnect();
//   const { signMessageAsync } = useWalletSignMessage();

//   const [certificate, setCertificate] = useState<PublicCertificateRecord | null>(null);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState<string | null>(null);
//   const [copied, setCopied] = useState(false);
//   const [certificateUrl, setCertificateUrl] = useState<string | null>(null);
//   const [encryptedBytes, setEncryptedBytes] = useState<ArrayBuffer | null>(null);
//   const [unlocking, setUnlocking] = useState(false);
//   const [unlockError, setUnlockError] = useState<string | null>(null);

//   const shareUrl = useMemo(() => window.location.href, []);

//   useEffect(() => {
//     let isActive = true;
//     let objectUrl: string | null = null;

//     const load = async () => {
//       if (!resolvedShareToken) {
//         if (isActive) {
//           setError("Invalid share link");
//           setLoading(false);
//         }
//         return;
//       }

//       console.log("[PublicCertificate] load:start", {
//         shareToken: shortToken(resolvedShareToken),
//       });

//       try {
//         const certData = await fetchPublicCertificate(resolvedShareToken);

//         console.log("[PublicCertificate] load:public-certificate-payload", {
//           assetId: certData.asset_id,
//           title: certData.title,
//           shareToken: shortToken(certData.share_token),
//           requiresWalletUnwrap: certData.requires_wallet_unwrap,
//           chainValid: certData.chain_verification?.valid,
//           certificateId: certData.chain_verification?.certificate_id,
//           cid: shortToken(certData.encrypted_cid),
//         });

//         if (!certData.chain_verification?.valid) {
//           throw new Error("Certificate failed on-chain verification");
//         }

//         if (!isActive) {
//           return;
//         }
//         setCertificate(certData);

//         const bytes = await fetchCertificateBytes(certData.share_token);
//         console.log("[PublicCertificate] load:certificate-bytes-received", {
//           byteLength: bytes.byteLength,
//           requiresWalletUnwrap: certData.requires_wallet_unwrap,
//         });

//         if (!isActive) {
//           return;
//         }

//         setEncryptedBytes(bytes);

//         if (!certData.requires_wallet_unwrap) {
//           const mimeType = certData.type || "application/pdf";
//           objectUrl = URL.createObjectURL(new Blob([bytes], { type: mimeType }));
//           setCertificateUrl(objectUrl);
//           console.log("[PublicCertificate] load:certificate-url-created", {
//             mimeType,
//           });
//         }
//       } catch (loadError) {
//         if (!isActive) {
//           return;
//         }

//         console.error("Failed to load certificate:", loadError);

//         if (loadError instanceof DOMException && loadError.name === "AbortError") {
//           setError("Certificate request timed out. Please try again.");
//         } else {
//           setError(toErrorMessage(loadError, "Failed to load certificate"));
//         }
//       } finally {
//         if (isActive) {
//           setLoading(false);
//         }
//       }
//     };

//     void load();

//     return () => {
//       isActive = false;
//       if (objectUrl) {
//         URL.revokeObjectURL(objectUrl);
//       }
//     };
//   }, [resolvedShareToken]);

//   useEffect(
//     () => () => {
//       if (certificateUrl) {
//         URL.revokeObjectURL(certificateUrl);
//       }
//     },
//     [certificateUrl],
//   );

//   const ensureWalletConnected = useCallback(async (): Promise<string> => {
//     if (address) {
//       return address;
//     }

//     if (!connectors.length) {
//       throw new Error("No wallet connector available");
//     }

//     const connector = connectors.find((item) => item.id === "injected") || connectors[0];

//     try {
//       const result = await connectAsync({ connector });
//       const connectedAddress = result.accounts[0];
//       if (!connectedAddress) {
//         throw new Error("Failed to connect wallet");
//       }
//       return connectedAddress;
//     } catch (walletError) {
//       const message = toErrorMessage(walletError, "").toLowerCase();
//       if (message.includes("already connected") && address) {
//         return address;
//       }
//       throw walletError;
//     }
//   }, [address, connectAsync, connectors]);

//   const unlockAndDecrypt = useCallback(async () => {
//     if (!certificate || !encryptedBytes) {
//       return;
//     }

//     setUnlocking(true);
//     setUnlockError(null);

//     try {
//       const walletAddress = address?.toLowerCase();
//       if (!walletAddress) {
//         throw new Error('No wallet connected. Please connect your wallet or sign in with Web3Auth.');
//       }
//       const challenge = await requestUnwrapChallenge(certificate.share_token, walletAddress);
//       const signature = await signMessageAsync({ message: challenge.message });

//       const unwrapData = await unwrapCertificateKey({
//         shareToken: certificate.share_token,
//         walletAddress,
//         nonce: challenge.nonce,
//         signature,
//       });

//       const plaintext = await decryptStoredFile(encryptedBytes, unwrapData.wrapped_key);
//       const mimeType = certificate.type || "application/pdf";
//       const objectUrl = URL.createObjectURL(new Blob([plaintext], { type: mimeType }));

//       setCertificateUrl((previous) => {
//         if (previous) {
//           URL.revokeObjectURL(previous);
//         }
//         return objectUrl;
//       });
//     } catch (unlockingError) {
//       console.error("Failed to unlock certificate:", unlockingError);
//       if (unlockingError instanceof DOMException && unlockingError.name === "AbortError") {
//         setUnlockError("Unlock request timed out. Please retry.");
//       } else {
//         setUnlockError(toErrorMessage(unlockingError, "Failed to unlock certificate"));
//       }
//     } finally {
//       setUnlocking(false);
//     }
//   }, [certificate, encryptedBytes, ensureWalletConnected, signMessageAsync]);

//   const copyShareLink = () => {
//     navigator.clipboard.writeText(shareUrl);
//     setCopied(true);
//     window.setTimeout(() => setCopied(false), 2000);
//   };

//   if (loading) {
//     return (
//       <div className="flex min-h-screen items-center justify-center">
//         <Loader2 className="animate-spin" />
//       </div>
//     );
//   }

//   if (error) {
//     return (
//       <div className="flex min-h-screen items-center justify-center">
//         <Card className="max-w-md border-red-300">
//           <CardContent className="pt-6">
//             <div className="flex gap-3">
//               <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
//               <div>
//                 <h2 className="font-semibold text-red-900">Error</h2>
//                 <p className="mt-1 text-sm text-red-700">{error}</p>
//               </div>
//             </div>
//           </CardContent>
//         </Card>
//       </div>
//     );
//   }

//   if (!certificate) {
//     return (
//       <div className="flex min-h-screen items-center justify-center">
//         <p className="text-muted-foreground">Certificate not found</p>
//       </div>
//     );
//   }

//   return (
//     <div className="min-h-[calc(100vh-64px)] bg-[#0B0F19] bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCI+PHBhdGggZD0iTTAgMGg0MHY0MEgweiIgZmlsbD0ibm9uZSIvPjxwYXRoIGQ9Ik0wIDBoNDB2NDBIMHoiIGZpbGw9Im5vbmUiIHN0cm9rZT0icmdiYSgyNTUsMjU1LDI1NSwwLjAyKSIvPjwvc3ZnPg==')] py-12 text-slate-200">
//       <div className="container mx-auto mb-8 max-w-5xl px-4">

//         {/* Header Section */}
//         <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
//           <div>
//             <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-500/10 border border-blue-500/20 rounded-full mb-4">
//               <ShieldCheck className="h-4 w-4 text-blue-400" />
//               <span className="text-xs font-medium text-blue-300 tracking-wide uppercase">On-chain verified before display</span>
//             </div>
//             <h1 className="text-4xl font-extrabold tracking-tight text-white">{certificate.title}</h1>
//             <p className="text-slate-400 mt-2 font-mono text-sm">
//               Issued: {new Date(certificate.created_at).toLocaleDateString()}
//             </p>
//           </div>
//           <Button variant="outline" onClick={copyShareLink} className="gap-2 shrink-0 bg-slate-800/50 border-slate-700 hover:bg-slate-700 hover:text-white text-slate-300 h-10">
//             {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
//             {copied ? "Copied Link" : "Share Credential"}
//           </Button>
//         </div>

//         {/* Blockchain Evidence Panel */}
//         <div className="grid md:grid-cols-2 gap-4 mb-8">
//           <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-5 backdrop-blur-sm">
//             <div className="flex items-center gap-2 font-semibold text-emerald-400 mb-4">
//               <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.6)]" />
//               Authentic Blockchain Record
//             </div>
//             <div className="space-y-3">
//               <div>
//                 <span className="text-emerald-500/60 text-[10px] uppercase font-bold tracking-wider block mb-0.5">Certificate ID</span>
//                 <span className="font-mono text-sm text-emerald-100">{certificate.chain_verification.certificate_id || "PENDING"}</span>
//               </div>
//             </div>
//           </div>

//           <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-5 backdrop-blur-sm">
//             <div className="space-y-3 h-full flex flex-col justify-center">
//               <div>
//                 <span className="text-indigo-400/60 text-[10px] uppercase font-bold tracking-wider block mb-0.5">Commitment Hash (SHA-256)</span>
//                 <span className="font-mono text-[13px] text-indigo-100 break-all leading-relaxed">
//                   {certificate.chain_verification.commitment_hash}
//                 </span>
//               </div>
//             </div>
//           </div>
//         </div>

//         {/* Document Viewer */}
//         <div className="rounded-xl border border-slate-800 bg-slate-900/50 overflow-hidden shadow-2xl backdrop-blur-sm relative">

//           {/* Subtle top glow */}
//           <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-blue-500/50 to-transparent" />

//           {certificateUrl ? (
//             <div className="w-full bg-[#0B0F19]">
//               {/* Aspect ratio container for horizontal certs generally 1200x800 (1.5) */}
//               <div className="relative w-full overflow-hidden" style={{ paddingBottom: '70%' }}>
//                 <iframe
//                   src={certificateUrl}
//                   title={certificate.title}
//                   className="absolute inset-0 w-full h-full border-0"
//                 />
//               </div>
//             </div>
//           ) : (
//             <div className="p-12 flex flex-col items-center justify-center text-center space-y-6 min-h-[500px]">
//               <div className="relative">
//                 <div className="absolute -inset-4 bg-amber-500/20 blur-xl rounded-full" />
//                 <div className="h-16 w-16 rounded-2xl bg-slate-800 border border-amber-500/30 flex items-center justify-center text-amber-400 relative z-10 shadow-lg">
//                   <Lock className="h-8 w-8" />
//                 </div>
//               </div>
//               <div className="max-w-md">
//                 <h4 className="font-semibold text-xl text-white mb-2">Encrypted Vault Document</h4>
//                 <p className="text-slate-400 leading-relaxed text-sm">
//                   This credential is mathematically locked. Connect with an authorized wallet and cryptographically sign the challenge to unwrap the decryption key.
//                 </p>
//               </div>

//               {unlockError ? <p className="text-sm text-red-400 bg-red-400/10 px-4 py-2 rounded-lg border border-red-400/20">{unlockError}</p> : null}

//               <Button
//                 onClick={() => void unlockAndDecrypt()}
//                 disabled={unlocking || !encryptedBytes}
//                 size="lg"
//                 className="mt-4 gap-3 px-8 bg-amber-500 hover:bg-amber-600 text-slate-900 font-bold tracking-wide h-12"
//               >
//                 {unlocking ? (
//                   <>
//                     <Loader2 className="h-5 w-5 animate-spin" />
//                     Unwrapping Key...
//                   </>
//                 ) : (
//                   "Connect Wallet to Decrypt"
//                 )}
//               </Button>
//             </div>
//           )}
//         </div>
//       </div>
//     </div>
//   );
// }





import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { useConnect } from "wagmi";
import { Loader2, AlertCircle, Copy, Check, Lock, ShieldCheck, ShieldAlert } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { decryptStoredFile } from "@/lib/decryption";
import { useWalletAccount } from "@/hooks/useWalletAccount";
import { useWalletSignMessage } from "@/hooks/useWalletSignMessage";
import {
  fetchCertificateBytes,
  fetchPublicCertificate,
  requestUnwrapChallenge,
  shortToken,
  unwrapCertificateKey,
} from "@/features/certificates/services/publicCertificateService";
import type { PublicCertificateRecord } from "@/features/certificates/types/certificate";

function toErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

export default function CertificateDetailsPage() {
  const { shareToken, id } = useParams();
  const resolvedShareToken = shareToken ?? id;

  const { address } = useWalletAccount();
  const { connectors, connectAsync } = useConnect();
  const { signMessageAsync } = useWalletSignMessage();

  const [certificate, setCertificate] = useState<PublicCertificateRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [certificateUrl, setCertificateUrl] = useState<string | null>(null);
  const [encryptedBytes, setEncryptedBytes] = useState<ArrayBuffer | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  const shareUrl = useMemo(() => window.location.href, []);

  useEffect(() => {
    let isActive = true;
    let objectUrl: string | null = null;

    const load = async () => {
      if (!resolvedShareToken) {
        if (isActive) {
          setError("Invalid share link");
          setLoading(false);
        }
        return;
      }

      console.log("[PublicCertificate] load:start", {
        shareToken: shortToken(resolvedShareToken),
      });

      try {
        // ✅ Step 1: Fetch certificate metadata — no verification gate
        const certData = await fetchPublicCertificate(resolvedShareToken);

        console.log("[PublicCertificate] load:metadata-received", {
          assetId: certData.asset_id,
          title: certData.title,
          requiresWalletUnwrap: certData.requires_wallet_unwrap,
          chainValid: certData.chain_verification?.valid,
        });

        if (!isActive) return;
        setCertificate(certData);

        // ✅ Step 2: Fetch the actual certificate bytes (decrypt server-side)
        const bytes = await fetchCertificateBytes(certData.share_token);

        console.log("[PublicCertificate] load:bytes-received", {
          byteLength: bytes.byteLength,
          requiresWalletUnwrap: certData.requires_wallet_unwrap,
        });

        if (!isActive) return;
        setEncryptedBytes(bytes);

        // ✅ Step 3: If no wallet unwrap needed, display directly
        if (!certData.requires_wallet_unwrap) {
          const mimeType = certData.type || "application/pdf";
          objectUrl = URL.createObjectURL(new Blob([bytes], { type: mimeType }));
          setCertificateUrl(objectUrl);
          console.log("[PublicCertificate] load:ready-to-display", { mimeType });
        }
      } catch (loadError) {
        if (!isActive) return;
        console.error("Failed to load certificate:", loadError);
        if (loadError instanceof DOMException && loadError.name === "AbortError") {
          setError("Certificate request timed out. Please try again.");
        } else {
          setError(toErrorMessage(loadError, "Failed to load certificate"));
        }
      } finally {
        if (isActive) setLoading(false);
      }
    };

    void load();

    return () => {
      isActive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [resolvedShareToken]);

  useEffect(
    () => () => {
      if (certificateUrl) URL.revokeObjectURL(certificateUrl);
    },
    [certificateUrl],
  );

  const ensureWalletConnected = useCallback(async (): Promise<string> => {
    if (address) return address;
    if (!connectors.length) throw new Error("No wallet connector available");

    const connector = connectors.find((item) => item.id === "injected") || connectors[0];
    try {
      const result = await connectAsync({ connector });
      const connectedAddress = result.accounts[0];
      if (!connectedAddress) throw new Error("Failed to connect wallet");
      return connectedAddress;
    } catch (walletError) {
      const message = toErrorMessage(walletError, "").toLowerCase();
      if (message.includes("already connected") && address) return address;
      throw walletError;
    }
  }, [address, connectAsync, connectors]);

  const unlockAndDecrypt = useCallback(async () => {
    if (!certificate || !encryptedBytes) return;

    setUnlocking(true);
    setUnlockError(null);

    try {
      const walletAddress = address?.toLowerCase();
      if (!walletAddress) {
        throw new Error("No wallet connected. Please connect your wallet.");
      }

      const challenge = await requestUnwrapChallenge(certificate.share_token, walletAddress);
      const signature = await signMessageAsync({ message: challenge.message });

      const unwrapData = await unwrapCertificateKey({
        shareToken: certificate.share_token,
        walletAddress,
        nonce: challenge.nonce,
        signature,
      });

      const plaintext = await decryptStoredFile(encryptedBytes, unwrapData.wrapped_key);
      const mimeType = certificate.type || "application/pdf";
      const objectUrl = URL.createObjectURL(new Blob([plaintext], { type: mimeType }));

      setCertificateUrl((previous) => {
        if (previous) URL.revokeObjectURL(previous);
        return objectUrl;
      });
    } catch (unlockingError) {
      console.error("Failed to unlock certificate:", unlockingError);
      if (unlockingError instanceof DOMException && unlockingError.name === "AbortError") {
        setUnlockError("Unlock request timed out. Please retry.");
      } else {
        setUnlockError(toErrorMessage(unlockingError, "Failed to unlock certificate"));
      }
    } finally {
      setUnlocking(false);
    }
  }, [certificate, encryptedBytes, signMessageAsync]);

  const copyShareLink = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0F19]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="animate-spin h-8 w-8 text-blue-400" />
          <p className="text-slate-400 text-sm">Loading certificate...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0F19]">
        <Card className="max-w-md border-red-900/50 bg-red-950/20">
          <CardContent className="pt-6">
            <div className="flex gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
              <div>
                <h2 className="font-semibold text-red-400">Error</h2>
                <p className="mt-1 text-sm text-red-300/80">{error}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!certificate) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0F19]">
        <p className="text-slate-500">Certificate not found</p>
      </div>
    );
  }

  const chainValid = certificate.chain_verification?.valid;

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#0B0F19] bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCI+PHBhdGggZD0iTTAgMGg0MHY0MEgweiIgZmlsbD0ibm9uZSIvPjxwYXRoIGQ9Ik0wIDBoNDB2NDBIMHoiIGZpbGw9Im5vbmUiIHN0cm9rZT0icmdiYSgyNTUsMjU1LDI1NSwwLjAyKSIvPjwvc3ZnPg==')] py-12 text-slate-200">
      <div className="container mx-auto mb-8 max-w-5xl px-4">

        {/* Header */}
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            {/* ✅ Chain verification is informational only — never blocks viewing */}
            <div className={`inline-flex items-center gap-2 px-3 py-1 border rounded-full mb-4 ${
              chainValid
                ? "bg-blue-500/10 border-blue-500/20"
                : "bg-yellow-500/10 border-yellow-500/20"
            }`}>
              {chainValid
                ? <ShieldCheck className="h-4 w-4 text-blue-400" />
                : <ShieldAlert className="h-4 w-4 text-yellow-400" />
              }
              <span className={`text-xs font-medium tracking-wide uppercase ${
                chainValid ? "text-blue-300" : "text-yellow-300"
              }`}>
                {chainValid ? "On-chain verified" : "Chain verification pending"}
              </span>
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight text-white">
              {certificate.title}
            </h1>
            <p className="text-slate-400 mt-2 font-mono text-sm">
              Issued: {new Date(certificate.created_at).toLocaleDateString()}
            </p>
          </div>
          <Button
            variant="outline"
            onClick={copyShareLink}
            className="gap-2 shrink-0 bg-slate-800/50 border-slate-700 hover:bg-slate-700 hover:text-white text-slate-300 h-10"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copied Link" : "Share Credential"}
          </Button>
        </div>

        {/* Blockchain Evidence Panel */}
        <div className="grid md:grid-cols-2 gap-4 mb-8">
          <div className={`rounded-xl border p-5 backdrop-blur-sm ${
            chainValid
              ? "border-emerald-500/20 bg-emerald-500/5"
              : "border-yellow-500/20 bg-yellow-500/5"
          }`}>
            <div className={`flex items-center gap-2 font-semibold mb-4 ${
              chainValid ? "text-emerald-400" : "text-yellow-400"
            }`}>
              <div className={`h-2 w-2 rounded-full ${
                chainValid
                  ? "bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.6)]"
                  : "bg-yellow-500"
              }`} />
              {chainValid ? "Authentic Blockchain Record" : "Verification Pending"}
            </div>
            <div className="space-y-3">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider block mb-0.5 opacity-60">
                  Certificate ID
                </span>
                <span className="font-mono text-sm text-slate-100">
                  {certificate.chain_verification?.certificate_id || "PENDING"}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-5 backdrop-blur-sm">
            <div className="space-y-3 h-full flex flex-col justify-center">
              <div>
                <span className="text-indigo-400/60 text-[10px] uppercase font-bold tracking-wider block mb-0.5">
                  Commitment Hash (SHA-256)
                </span>
                <span className="font-mono text-[13px] text-indigo-100 break-all leading-relaxed">
                  {certificate.chain_verification?.commitment_hash || "—"}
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
              <div className="relative w-full overflow-hidden" style={{ paddingBottom: "70%" }}>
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
                  This credential is mathematically locked. Connect with an authorized wallet
                  and cryptographically sign the challenge to unwrap the decryption key.
                </p>
              </div>

              {unlockError && (
                <p className="text-sm text-red-400 bg-red-400/10 px-4 py-2 rounded-lg border border-red-400/20">
                  {unlockError}
                </p>
              )}

              <Button
                onClick={() => void unlockAndDecrypt()}
                disabled={unlocking || !encryptedBytes}
                size="lg"
                className="mt-4 gap-3 px-8 bg-amber-500 hover:bg-amber-600 text-slate-900 font-bold tracking-wide h-12"
              >
                {unlocking ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Unwrapping Key...
                  </>
                ) : (
                  "Connect Wallet to Decrypt"
                )}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}