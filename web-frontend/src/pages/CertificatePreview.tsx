// import { useEffect, useState, useCallback } from 'react';
// import { useLocation, useNavigate } from 'react-router-dom';
// import { Button } from '@/components/ui/button';
// import { certificatesApi } from "@/api/certificates";
// import { issuePreparedCertificatesWithWallet } from '@/lib/certificateChain';
// import { toast } from 'sonner';
// import { useChainId, useSignMessage } from 'wagmi';
// import { useWalletAccount } from '@/hooks/useWalletAccount';
// import { svgFromData } from '@/features/certificates/utils/certificateSvg';
// import { deriveCertificatePreviewData } from '@/features/certificates/utils/schemaPreviewData';
// import { API_BASE_URL } from '@/lib/apiConfig';
// import { getAuthTokenFromStorage } from '@/services/sessionStorage';

// interface ChainResult {
//   certificateId: string;
//   txHash: string;
// }

// interface PreviewAsset {
//   encrypted_cid: string;
//   content_hash?: string;
//   asset_id?: string;
//   share_token?: string | null;
// }

// interface SchemaField {
//   key: string;
//   label: string;
//   value?: unknown;
// }

// interface DynamicSchema {
//   title?: string;
//   use_case?: string;
//   fields: SchemaField[];
// }

// interface PreviewState {
//   title?: string;
//   recipient?: string;
//   description?: string;
//   issuerName?: string;
//   issuerWallet?: string;
//   issuerChainId?: number;
//   issuerAuthorityUrl?: string;
//   date?: string;
//   outputFormat?: 'PDF' | 'PNG' | 'JPG' | 'WEBP';
//   signature?: string;
//   commitmentHash?: string;
//   chainResult?: ChainResult;
//   schema?: DynamicSchema;
//   request_id?: string;
//   recipient_email?: string;
// }

// // ✅ Mark a certificate request as APPROVED after issuance
// async function markRequestApproved(requestId: string) {
//   const token = getAuthTokenFromStorage();
//   try {
//     await fetch(`${API_BASE_URL}/requests/${requestId}`, {
//       method: 'PATCH',
//       headers: {
//         'Content-Type': 'application/json',
//         ...(token ? { Authorization: `Bearer ${token}` } : {}),
//       },
//       body: JSON.stringify({ status: 'APPROVED' }),
//     });
//   } catch {
//     // non-fatal
//   }
// }

// export default function CertificatePreview() {
//   const { state: locationState } = useLocation();
//   const { address } = useWalletAccount();
//   const chainId = useChainId();
//   const hasState = Boolean(locationState);
//   const rawState = (locationState ?? {}) as PreviewState;

//   const schemaPreview = rawState.schema
//     ? deriveCertificatePreviewData({
//       schema: rawState.schema,
//       fallbackIssuerWallet: address || "",
//       fallbackIssuerChainId: chainId,
//     })
//     : null;

//   const state: PreviewState = rawState.schema
//     ? {
//       ...rawState,
//       title: rawState.title || rawState.schema.title || schemaPreview?.title,
//       recipient: rawState.recipient || schemaPreview?.recipient,
//       description: rawState.description || rawState.schema.use_case || schemaPreview?.description,
//       date: rawState.date || schemaPreview?.date || new Date().toISOString(),
//       issuerName: rawState.issuerName || schemaPreview?.issuerName || "",
//       issuerWallet: rawState.issuerWallet || schemaPreview?.issuerWallet || "",
//       issuerChainId: rawState.issuerChainId || schemaPreview?.issuerChainId || chainId,
//       issuerAuthorityUrl: rawState.issuerAuthorityUrl || schemaPreview?.issuerAuthorityUrl || "",
//     }
//     : rawState;

//   const navigate = useNavigate();
//   const { signMessageAsync } = useSignMessage();
//   const [lastAsset, setLastAsset] = useState<PreviewAsset | null>(null);
//   const [chainResult, setChainResult] = useState<ChainResult | null>(null);
//   const [busy, setBusy] = useState(false);
//   const [busyStage, setBusyStage] = useState<string>('');
//   const [ipfsStorageAttempted, setIpfsStorageAttempted] = useState(false);
//   const [issuanceComplete, setIssuanceComplete] = useState(false);

//   useEffect(() => {
//     if (!hasState) navigate('/certificates/new');
//   }, [hasState, navigate]);

//   useEffect(() => {
//     const cr = state.chainResult;
//     if (cr?.certificateId && cr?.txHash) {
//       setChainResult({ certificateId: cr.certificateId, txHash: cr.txHash });
//     }
//   }, [state]);

//   const svgToBlob = async (svgStr: string, type: string, signatureDataUrl?: string) => {
//     const img = new Image();
//     img.src = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svgStr)))}`;
//     await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(new Error('SVG load failed')); });
//     const canvas = document.createElement('canvas');
//     canvas.width = img.naturalWidth || 1200;
//     canvas.height = img.naturalHeight || 800;
//     const ctx = canvas.getContext('2d')!;
//     ctx.fillStyle = '#0B0F19';
//     ctx.fillRect(0, 0, canvas.width, canvas.height);
//     ctx.drawImage(img, 0, 0);
//     if (signatureDataUrl) {
//       const sig = new Image();
//       sig.src = signatureDataUrl;
//       await new Promise<void>((res, rej) => { sig.onload = () => res(); sig.onerror = () => rej(new Error('Sig load failed')); });
//       ctx.drawImage(sig, 880, 550, 220, 140);
//     }
//     return new Promise<Blob>((res, rej) => canvas.toBlob(b => b ? res(b) : rej(new Error('Blob failed')), type));
//   };

//   const blobToDataURL = (blob: Blob) => new Promise<string>((res, rej) => {
//     const r = new FileReader();
//     r.onload = () => res(r.result as string);
//     r.onerror = rej;
//     r.readAsDataURL(blob);
//   });

//   const withTimeout = <T,>(p: Promise<T>, ms: number, msg: string) =>
//     Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error(msg)), ms))]);

//   const generateFileBlob = useCallback(async () => {
//     const rawSvg = svgFromData({ ...state }, true);
//     let fileBlob: Blob;
//     let mime = 'application/octet-stream';
//     let filename = `${(state.title || 'certificate').replace(/\s+/g, '_')}_${Date.now()}`;

//     if (state.outputFormat === 'PDF') {
//       try {
//         const pngBlob = await svgToBlob(rawSvg, 'image/png', state.signature);
//         const pngDataUrl = await blobToDataURL(pngBlob);
//         const { jsPDF } = await import('jspdf');
//         const img = new Image();
//         img.src = pngDataUrl;
//         await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(); });
//         const w = img.naturalWidth || 1200; const h = img.naturalHeight || 800;
//         const doc = new jsPDF({ unit: 'px', format: [w, h], orientation: w > h ? 'landscape' : 'portrait' });
//         doc.addImage(pngDataUrl, 'PNG', 0, 0, w, h);
//         fileBlob = doc.output('blob'); mime = 'application/pdf'; filename += '.pdf';
//       } catch {
//         fileBlob = await svgToBlob(rawSvg, 'image/png', state.signature); mime = 'image/png'; filename += '.png';
//       }
//     } else if (state.outputFormat === 'PNG') {
//       fileBlob = await svgToBlob(rawSvg, 'image/png', state.signature); mime = 'image/png'; filename += '.png';
//     } else if (state.outputFormat === 'JPG') {
//       fileBlob = await svgToBlob(rawSvg, 'image/jpeg', state.signature); mime = 'image/jpeg'; filename += '.jpg';
//     } else {
//       fileBlob = await svgToBlob(rawSvg, 'image/webp', state.signature); mime = 'image/webp'; filename += '.webp';
//     }
//     return { fileBlob, mime, filename };
//   }, [state]);

//   const handleStore = useCallback(async () => {
//     setBusy(true); setBusyStage('Preparing certificate');
//     try {
//       if (!address) { toast.error('Connect your wallet first'); return; }
//       const commitmentHash = state.commitmentHash;
//       if (!commitmentHash) { toast.error('Missing commitment hash'); return; }
//       if (!/^0x[0-9a-fA-F]{64}$/.test(commitmentHash)) { toast.error('Invalid hash format'); return; }

//       const { fileBlob, mime, filename } = await generateFileBlob();

//       try {
//         setBusyStage('Checking IPFS node');
//         const health = await certificatesApi.checkIpfsHealth();
//         if (!health?.connected) { toast.error('IPFS node unreachable: ' + (health?.error || 'no details')); return; }
//       } catch { /* ignore health check errors */ }

//       if (!fileBlob || fileBlob.size === 0) { toast.error('Generated file is empty'); return; }

//       setBusyStage('Encrypting certificate');
//       const key = await window.crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
//       const iv = window.crypto.getRandomValues(new Uint8Array(12));
//       const ciphertextBuffer = await window.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, await fileBlob.arrayBuffer());

//       const timestamp = Date.now();
//       const message = `Certisure Security Handshake\nTimestamp: ${timestamp}\n\nSign to secure asset: ${filename}`;
//       let wrapperHex: string;
//       try {
//         setBusyStage('Waiting for wallet signature');
//         const sig = await withTimeout(signMessageAsync({ account: address as `0x${string}`, message }), 25000, 'Signature timed out');
//         const wh = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(sig));
//         wrapperHex = Array.from(new Uint8Array(wh)).map(b => b.toString(16).padStart(2, '0')).join('');
//       } catch {
//         toast.warning('Signature timed out — using fallback key wrapping.');
//         const fb = await window.crypto.subtle.digest('SHA-256', window.crypto.getRandomValues(new Uint8Array(32)));
//         wrapperHex = Array.from(new Uint8Array(fb)).map(b => b.toString(16).padStart(2, '0')).join('');
//       }

//       const rawKey = await window.crypto.subtle.exportKey('raw', key);
//       const rawKeyHex = Array.from(new Uint8Array(rawKey)).map(b => b.toString(16).padStart(2, '0')).join('');
//       const wrappedKey = btoa(JSON.stringify({ algo: 'aes-256-gcm-wrapped', owner: address, ciphertext: `sig_locked_${rawKeyHex}`, vaultId: wrapperHex.substring(0, 8), ts: timestamp }));

//       const ivArr = new Uint8Array(iv);
//       const ctArr = new Uint8Array(ciphertextBuffer);
//       const combined = new Uint8Array(ivArr.length + ctArr.length);
//       combined.set(ivArr, 0); combined.set(ctArr, ivArr.length);
//       const encryptedBlob = new Blob([combined], { type: 'application/octet-stream' });

//       setBusyStage('Uploading to IPFS');
//       const res = await withTimeout(certificatesApi.uploadEncryptedAsset(encryptedBlob, {
//         title: filename, type: mime, content_hash: commitmentHash, wallet_address: address, wrapped_key: wrappedKey,
//         ...(state.recipient_email ? { recipient_email: state.recipient_email } : {}),
//       }), 60000, 'IPFS upload timed out');
//       setLastAsset(res.asset);

//       if (!chainResult) {
//         setBusyStage('Registering commitment');
//         await certificatesApi.registerCommitment(commitmentHash, wrappedKey);
//         setBusyStage('Issuing on-chain');
//         const issuance = await issuePreparedCertificatesWithWallet([{ row_index: 0, row_number: 1, metadata: { commitment_hash: commitmentHash } }]);
//         const first = issuance.issued[0];
//         if (!first) throw new Error(issuance.failed[0]?.error || 'On-chain issuance failed');
//         setChainResult({ certificateId: first.certificateId, txHash: first.txHash });
//         if (res.asset?.asset_id) {
//           try { await certificatesApi.bindCertificateToAsset(res.asset.asset_id, first.certificateId); } catch { /* non-fatal */ }
//         }
//       }

//       // ✅ Mark the linked certificate request as APPROVED
//       if (state.request_id) {
//         await markRequestApproved(state.request_id);
//       }

//       setIssuanceComplete(true);
//       toast.success('Certificate stored and issued on-chain!');
//     } catch (err) {
//       toast.error(err instanceof Error ? err.message : 'Failed to store');
//     } finally {
//       setBusyStage(''); setBusy(false);
//     }
//   }, [address, chainResult, generateFileBlob, signMessageAsync, state]);

//   const handleDownload = async () => {
//     try {
//       const { fileBlob, filename } = await generateFileBlob();
//       const url = URL.createObjectURL(fileBlob);
//       const a = document.createElement('a');
//       a.href = url; a.download = filename;
//       document.body.appendChild(a); a.click(); a.remove();
//       URL.revokeObjectURL(url);
//       toast.success('Download started');
//     } catch (err) {
//       toast.error('Download failed');
//       console.error(err);
//     }
//   };

//   useEffect(() => {
//     if (hasState && address && !ipfsStorageAttempted && !lastAsset) {
//       void handleStore();
//       setIpfsStorageAttempted(true);
//     }
//   }, [hasState, address, ipfsStorageAttempted, lastAsset, handleStore]);

//   if (!hasState) return null;

//   const svg = svgFromData({ ...state })
//     .replace(/width='1200'/g, "width='100%'")
//     .replace(/height='800'/g, "height='100%'");

//   return (
//     <div className="min-h-screen bg-[#0B0F19]">

//       {/* Certificate preview */}
//       <div className="relative w-full" style={{ paddingBottom: '66.67%' }}>
//         <div
//           className="absolute inset-0 w-full h-full"
//           dangerouslySetInnerHTML={{ __html: svg }}
//         />
//       </div>

//       {/* Action bar */}
//       <div className="max-w-4xl mx-auto px-6 py-6 space-y-4">

//         <div className="flex flex-wrap gap-3 justify-between items-center">
//           {/* Left — back to dashboard */}
//           <div>
//             <Button
//               variant="outline"
//               className="border-slate-700 text-slate-200 hover:bg-slate-800 gap-2"
//               onClick={() => navigate('/dashboard')}
//             >
//               ← Back to Dashboard
//             </Button>
//           </div>

//           {/* Right — edit + download + issue */}
//           <div className="flex flex-wrap gap-3">
//             {!issuanceComplete && (
//               <Button
//                 variant="ghost"
//                 className="text-slate-400 hover:text-white"
//                 onClick={() => navigate('/issuer/create', { state })}
//               >
//                 ← Edit
//               </Button>
//             )}
//             <Button
//               variant="outline"
//               className="border-slate-700 text-slate-200 hover:bg-slate-800"
//               onClick={handleDownload}
//             >
//               Download
//             </Button>
//             {!busy && !lastAsset && (
//               <Button className="bg-primary hover:bg-primary/90" onClick={() => void handleStore()}>
//                 Store on IPFS &amp; Issue On-chain
//               </Button>
//             )}
//             {busy && (
//               <Button disabled className="bg-primary/50">
//                 {busyStage ? `${busyStage}…` : 'Working…'}
//               </Button>
//             )}
//           </div>
//         </div>

//         {/* On-chain result */}
//         {chainResult && (
//           <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-5 space-y-2 text-sm">
//             <p className="font-semibold text-emerald-400 flex items-center gap-2">
//               <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.6)]" />
//               On-chain Issuance Confirmed
//             </p>
//             <div>
//               <p className="text-slate-500 text-xs uppercase tracking-wider mb-0.5">Certificate ID</p>
//               <p className="font-mono text-slate-200 break-all">{chainResult.certificateId}</p>
//             </div>
//             <div>
//               <p className="text-slate-500 text-xs uppercase tracking-wider mb-0.5">Tx Hash</p>
//               <p className="font-mono text-slate-200 break-all">{chainResult.txHash}</p>
//             </div>
//           </div>
//         )}

//         {/* IPFS result */}
//         {lastAsset && (
//           <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-5 space-y-2 text-sm">
//             <p className="font-semibold text-indigo-400">Stored on IPFS</p>
//             <div>
//               <p className="text-slate-500 text-xs uppercase tracking-wider mb-0.5">CID</p>
//               <a href={`https://ipfs.io/ipfs/${lastAsset.encrypted_cid}`} target="_blank" rel="noreferrer" className="font-mono text-indigo-400 hover:underline break-all">
//                 {lastAsset.encrypted_cid}
//               </a>
//             </div>
//             {lastAsset.content_hash && (
//               <div>
//                 <p className="text-slate-500 text-xs uppercase tracking-wider mb-0.5">Content Hash</p>
//                 <p className="font-mono text-slate-200 break-all">{lastAsset.content_hash}</p>
//               </div>
//             )}
//             {lastAsset.share_token && (
//               <div>
//                 <p className="text-slate-500 text-xs uppercase tracking-wider mb-0.5">Share Token</p>
//                 <p className="font-mono text-slate-200 break-all">{lastAsset.share_token}</p>
//               </div>
//             )}
//             {lastAsset.share_token && (
//               <div>
//                 <a
//                   href={`/certificates/${encodeURIComponent(lastAsset.share_token)}`}
//                   target="_blank"
//                   rel="noreferrer"
//                   className="text-indigo-300 hover:text-indigo-200 underline"
//                 >
//                   Open public certificate view
//                 </a>
//               </div>
//             )}
//           </div>
//         )}

//       </div>
//     </div>
//   );
// }








import { useEffect, useRef, useState, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { certificatesApi } from "@/api/certificates";
import { issuePreparedCertificatesWithWallet } from '@/lib/certificateChain';
import { toast } from 'sonner';
import { useChainId, useSignMessage } from 'wagmi';
import { useWalletAccount } from '@/hooks/useWalletAccount';
import { svgFromData } from '@/features/certificates/utils/certificateSvg';
import { deriveCertificatePreviewData } from '@/features/certificates/utils/schemaPreviewData';
import { API_BASE_URL } from '@/lib/apiConfig';
import { getAuthTokenFromStorage } from '@/services/sessionStorage';

interface ChainResult {
  certificateId: string;
  txHash: string;
}

interface PreviewAsset {
  encrypted_cid: string;
  content_hash?: string;
  asset_id?: string;
  share_token?: string | null;
}

interface SchemaField {
  key: string;
  label: string;
  value?: unknown;
}

interface DynamicSchema {
  title?: string;
  use_case?: string;
  fields: SchemaField[];
}

interface PreviewState {
  title?: string;
  recipient?: string;
  description?: string;
  issuerName?: string;
  issuerWallet?: string;
  issuerChainId?: number;
  issuerAuthorityUrl?: string;
  date?: string;
  outputFormat?: 'PDF' | 'PNG' | 'JPG' | 'WEBP';
  signature?: string;
  commitmentHash?: string;
  chainResult?: ChainResult;
  schema?: DynamicSchema;
  request_id?: string;
  recipient_email?: string;
}

async function markRequestApproved(requestId: string) {
  const token = getAuthTokenFromStorage();
  try {
    await fetch(`${API_BASE_URL}/requests/${requestId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ status: 'APPROVED' }),
    });
  } catch {
    // non-fatal
  }
}

export default function CertificatePreview() {
  const { state: locationState } = useLocation();
  const { address } = useWalletAccount();
  const chainId = useChainId();
  const hasState = Boolean(locationState);
  const rawState = (locationState ?? {}) as PreviewState;

  const schemaPreview = rawState.schema
    ? deriveCertificatePreviewData({
      schema: rawState.schema,
      fallbackIssuerWallet: address || "",
      fallbackIssuerChainId: chainId,
    })
    : null;

  const state: PreviewState = rawState.schema
    ? {
      ...rawState,
      title: rawState.title || rawState.schema.title || schemaPreview?.title,
      recipient: rawState.recipient || schemaPreview?.recipient,
      description: rawState.description || rawState.schema.use_case || schemaPreview?.description,
      date: rawState.date || schemaPreview?.date || new Date().toISOString(),
      issuerName: rawState.issuerName || schemaPreview?.issuerName || "",
      issuerWallet: rawState.issuerWallet || schemaPreview?.issuerWallet || "",
      issuerChainId: rawState.issuerChainId || schemaPreview?.issuerChainId || chainId,
      issuerAuthorityUrl: rawState.issuerAuthorityUrl || schemaPreview?.issuerAuthorityUrl || "",
    }
    : rawState;

  const navigate = useNavigate();
  const { signMessageAsync } = useSignMessage();
  const [lastAsset, setLastAsset] = useState<PreviewAsset | null>(null);
  const [chainResult, setChainResult] = useState<ChainResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyStage, setBusyStage] = useState<string>('');
  const [issuanceComplete, setIssuanceComplete] = useState(false);

  // ✅ FIX: useRef guard prevents double-call from React StrictMode AND
  // from handleStore's reference changing on re-renders (which was the
  // original cause of the duplicate uploadEncryptedAsset call).
  const autoStoreCalledRef = useRef(false);

  useEffect(() => {
    if (!hasState) navigate('/certificates/new');
  }, [hasState, navigate]);

  useEffect(() => {
    const cr = state.chainResult;
    if (cr?.certificateId && cr?.txHash) {
      setChainResult({ certificateId: cr.certificateId, txHash: cr.txHash });
    }
  }, [state]);

  const svgToBlob = async (svgStr: string, type: string, signatureDataUrl?: string) => {
    const img = new Image();
    img.src = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svgStr)))}`;
    await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(new Error('SVG load failed')); });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || 1200;
    canvas.height = img.naturalHeight || 800;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#0B0F19';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);
    if (signatureDataUrl) {
      const sig = new Image();
      sig.src = signatureDataUrl;
      await new Promise<void>((res, rej) => { sig.onload = () => res(); sig.onerror = () => rej(new Error('Sig load failed')); });
      ctx.drawImage(sig, 880, 550, 220, 140);
    }
    return new Promise<Blob>((res, rej) => canvas.toBlob(b => b ? res(b) : rej(new Error('Blob failed')), type));
  };

  const blobToDataURL = (blob: Blob) => new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = rej;
    r.readAsDataURL(blob);
  });

  const withTimeout = <T,>(p: Promise<T>, ms: number, msg: string) =>
    Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error(msg)), ms))]);

  const generateFileBlob = useCallback(async () => {
    const rawSvg = svgFromData({ ...state }, true);
    let fileBlob: Blob;
    let mime = 'application/octet-stream';
    let filename = `${(state.title || 'certificate').replace(/\s+/g, '_')}_${Date.now()}`;

    if (state.outputFormat === 'PDF') {
      try {
        const pngBlob = await svgToBlob(rawSvg, 'image/png', state.signature);
        const pngDataUrl = await blobToDataURL(pngBlob);
        const { jsPDF } = await import('jspdf');
        const img = new Image();
        img.src = pngDataUrl;
        await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(); });
        const w = img.naturalWidth || 1200; const h = img.naturalHeight || 800;
        const doc = new jsPDF({ unit: 'px', format: [w, h], orientation: w > h ? 'landscape' : 'portrait' });
        doc.addImage(pngDataUrl, 'PNG', 0, 0, w, h);
        fileBlob = doc.output('blob'); mime = 'application/pdf'; filename += '.pdf';
      } catch {
        fileBlob = await svgToBlob(rawSvg, 'image/png', state.signature); mime = 'image/png'; filename += '.png';
      }
    } else if (state.outputFormat === 'PNG') {
      fileBlob = await svgToBlob(rawSvg, 'image/png', state.signature); mime = 'image/png'; filename += '.png';
    } else if (state.outputFormat === 'JPG') {
      fileBlob = await svgToBlob(rawSvg, 'image/jpeg', state.signature); mime = 'image/jpeg'; filename += '.jpg';
    } else {
      fileBlob = await svgToBlob(rawSvg, 'image/webp', state.signature); mime = 'image/webp'; filename += '.webp';
    }
    return { fileBlob, mime, filename };
  }, [state]);

  const handleDownload = async () => {
    try {
      const { fileBlob, filename } = await generateFileBlob();
      const url = URL.createObjectURL(fileBlob);
      const a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
      toast.success('Download started');
    } catch (err) {
      toast.error('Download failed');
      console.error(err);
    }
  };

  const handleStore = useCallback(async () => {
    // ✅ FIX: guard against concurrent calls (e.g. auto-trigger + manual button click)
    if (busy) return;
    setBusy(true); setBusyStage('Preparing certificate');
    try {
      if (!address) { toast.error('Connect your wallet first'); return; }
      const commitmentHash = state.commitmentHash;
      if (!commitmentHash) { toast.error('Missing commitment hash'); return; }
      if (!/^0x[0-9a-fA-F]{64}$/.test(commitmentHash)) { toast.error('Invalid hash format'); return; }

      const { fileBlob, mime, filename } = await generateFileBlob();

      try {
        setBusyStage('Checking IPFS node');
        const health = await certificatesApi.checkIpfsHealth();
        if (!health?.connected) { toast.error('IPFS node unreachable: ' + (health?.error || 'no details')); return; }
      } catch { /* ignore health check errors */ }

      if (!fileBlob || fileBlob.size === 0) { toast.error('Generated file is empty'); return; }

      setBusyStage('Encrypting certificate');
      const key = await window.crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
      const iv = window.crypto.getRandomValues(new Uint8Array(12));
      const ciphertextBuffer = await window.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, await fileBlob.arrayBuffer());

      const timestamp = Date.now();
      const message = `Certisure Security Handshake\nTimestamp: ${timestamp}\n\nSign to secure asset: ${filename}`;
      let wrapperHex: string;
      try {
        setBusyStage('Waiting for wallet signature');
        const sig = await withTimeout(signMessageAsync({ account: address as `0x${string}`, message }), 25000, 'Signature timed out');
        const wh = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(sig));
        wrapperHex = Array.from(new Uint8Array(wh)).map(b => b.toString(16).padStart(2, '0')).join('');
      } catch {
        toast.warning('Signature timed out — using fallback key wrapping.');
        const fb = await window.crypto.subtle.digest('SHA-256', window.crypto.getRandomValues(new Uint8Array(32)));
        wrapperHex = Array.from(new Uint8Array(fb)).map(b => b.toString(16).padStart(2, '0')).join('');
      }

      const rawKey = await window.crypto.subtle.exportKey('raw', key);
      const rawKeyHex = Array.from(new Uint8Array(rawKey)).map(b => b.toString(16).padStart(2, '0')).join('');
      const wrappedKey = btoa(JSON.stringify({ algo: 'aes-256-gcm-wrapped', owner: address, ciphertext: `sig_locked_${rawKeyHex}`, vaultId: wrapperHex.substring(0, 8), ts: timestamp }));

      const ivArr = new Uint8Array(iv);
      const ctArr = new Uint8Array(ciphertextBuffer);
      const combined = new Uint8Array(ivArr.length + ctArr.length);
      combined.set(ivArr, 0); combined.set(ctArr, ivArr.length);
      const encryptedBlob = new Blob([combined], { type: 'application/octet-stream' });

      setBusyStage('Uploading to IPFS');
      const res = await withTimeout(certificatesApi.uploadEncryptedAsset(encryptedBlob, {
        title: filename, type: mime, content_hash: commitmentHash, wallet_address: address, wrapped_key: wrappedKey,
        ...(state.recipient_email ? { recipient_email: state.recipient_email } : {}),
      }), 60000, 'IPFS upload timed out');
      setLastAsset(res.asset);

      if (!chainResult) {
        setBusyStage('Registering commitment');
        await certificatesApi.registerCommitment(commitmentHash, wrappedKey);
        setBusyStage('Issuing on-chain');
        const issuance = await issuePreparedCertificatesWithWallet([{ row_index: 0, row_number: 1, metadata: { commitment_hash: commitmentHash } }]);
        const first = issuance.issued[0];
        if (!first) throw new Error(issuance.failed[0]?.error || 'On-chain issuance failed');
        setChainResult({ certificateId: first.certificateId, txHash: first.txHash });
        if (res.asset?.asset_id) {
          try { await certificatesApi.bindCertificateToAsset(res.asset.asset_id, first.certificateId); } catch { /* non-fatal */ }
        }
      }

      if (state.request_id) {
        await markRequestApproved(state.request_id);
      }

      setIssuanceComplete(true);
      toast.success('Certificate stored and issued on-chain!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to store');
      // ✅ FIX: reset the ref on error so user can manually retry via button
      autoStoreCalledRef.current = false;
    } finally {
      setBusyStage(''); setBusy(false);
    }
  }, [address, chainResult, generateFileBlob, signMessageAsync, state, busy]);

  // ✅ FIX: Only depend on hasState + address. The ref ensures this fires
  // exactly once even under React StrictMode double-invoke.
  useEffect(() => {
    if (hasState && address && !autoStoreCalledRef.current && !lastAsset) {
      autoStoreCalledRef.current = true;
      void handleStore();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasState, address]);

  if (!hasState) return null;

  const svg = svgFromData({ ...state })
    .replace(/width='1200'/g, "width='100%'")
    .replace(/height='800'/g, "height='100%'");

  return (
    <div className="min-h-screen bg-[#0B0F19]">
      <div className="relative w-full" style={{ paddingBottom: '66.67%' }}>
        <div
          className="absolute inset-0 w-full h-full"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      </div>

      <div className="max-w-4xl mx-auto px-6 py-6 space-y-4">
        <div className="flex flex-wrap gap-3 justify-between items-center">
          <div>
            <Button
              variant="outline"
              className="border-slate-700 text-slate-200 hover:bg-slate-800 gap-2"
              onClick={() => navigate('/dashboard')}
            >
              ← Back to Dashboard
            </Button>
          </div>
          <div className="flex flex-wrap gap-3">
            {!issuanceComplete && (
              <Button
                variant="ghost"
                className="text-slate-400 hover:text-white"
                onClick={() => navigate('/issuer/create', { state })}
              >
                ← Edit
              </Button>
            )}
            <Button
              variant="outline"
              className="border-slate-700 text-slate-200 hover:bg-slate-800"
              onClick={handleDownload}
            >
              Download
            </Button>
            {/* ✅ FIX: manual button only shows when auto-store failed (ref was reset on error) */}
            {!busy && !lastAsset && !autoStoreCalledRef.current && (
              <Button className="bg-primary hover:bg-primary/90" onClick={() => void handleStore()}>
                Store on IPFS &amp; Issue On-chain
              </Button>
            )}
            {busy && (
              <Button disabled className="bg-primary/50">
                {busyStage ? `${busyStage}…` : 'Working…'}
              </Button>
            )}
          </div>
        </div>

        {chainResult && (
          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-5 space-y-2 text-sm">
            <p className="font-semibold text-emerald-400 flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.6)]" />
              On-chain Issuance Confirmed
            </p>
            <div>
              <p className="text-slate-500 text-xs uppercase tracking-wider mb-0.5">Certificate ID</p>
              <p className="font-mono text-slate-200 break-all">{chainResult.certificateId}</p>
            </div>
            <div>
              <p className="text-slate-500 text-xs uppercase tracking-wider mb-0.5">Tx Hash</p>
              <p className="font-mono text-slate-200 break-all">{chainResult.txHash}</p>
            </div>
          </div>
        )}

        {lastAsset && (
          <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-5 space-y-2 text-sm">
            <p className="font-semibold text-indigo-400">Stored on IPFS</p>
            <div>
              <p className="text-slate-500 text-xs uppercase tracking-wider mb-0.5">CID</p>
              <a href={`https://ipfs.io/ipfs/${lastAsset.encrypted_cid}`} target="_blank" rel="noreferrer" className="font-mono text-indigo-400 hover:underline break-all">
                {lastAsset.encrypted_cid}
              </a>
            </div>
            {lastAsset.content_hash && (
              <div>
                <p className="text-slate-500 text-xs uppercase tracking-wider mb-0.5">Content Hash</p>
                <p className="font-mono text-slate-200 break-all">{lastAsset.content_hash}</p>
              </div>
            )}
            {lastAsset.share_token && (
              <div>
                <p className="text-slate-500 text-xs uppercase tracking-wider mb-0.5">Share Token</p>
                <p className="font-mono text-slate-200 break-all">{lastAsset.share_token}</p>
              </div>
            )}
            {lastAsset.share_token && (
              <div>
                <a
                  href={`/certificates/${encodeURIComponent(lastAsset.share_token)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-indigo-300 hover:text-indigo-200 underline"
                >
                  Open public certificate view
                </a>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}