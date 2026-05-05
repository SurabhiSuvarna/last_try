const escapeXml = (s: string): string =>
  s?.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;') || '';

export interface CertSvgData {
  title?: string;
  recipient?: string;
  description?: string;
  date?: string;
  issuerName?: string;
  issuerWallet?: string;
  issuerChainId?: number;
  issuerAuthorityUrl?: string;
  signature?: string | null;
  commitmentHash?: string;
}

/**
 * Generates the blockchain-styled dark SVG for a certificate.
 * Used in CertificatePreview (full page) and CertificateLivePreview (inline editor).
 */
/** Pick a font-size for the certificate title that keeps it within the 1000px safe-zone. */
function titleFontSize(title: string): number {
  const len = title.length;
  if (len <= 22) return 64;
  if (len <= 35) return 52;
  if (len <= 48) return 40;
  if (len <= 62) return 32;
  return 26;
}

/**
 * Returns `textLength='N' lengthAdjust='spacingAndGlyphs'` ONLY when the text
 * is estimated to overflow `maxPx`. This prevents SVG from STRETCHING short text.
 * Rough average char width = fontSize × 0.58.
 */
function clamp(text: string, fontSizePx: number, maxPx: number): string {
  const estimated = text.length * fontSizePx * 0.58;
  return estimated > maxPx ? `textLength='${maxPx}' lengthAdjust='spacingAndGlyphs'` : '';
}

function normalizedWalletAddress(value: string | undefined): string {
  const wallet = (value || "").trim();
  return /^0x[a-fA-F0-9]{40}$/.test(wallet) ? wallet : "";
}

function normalizedHttpUrl(value: string | undefined): string {
  const raw = (value || "").trim();
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}

function compactWalletLabel(wallet: string): string {
  if (wallet.length < 12) return wallet;
  return `${wallet.slice(0, 6)}...${wallet.slice(-4)}`;
}

function explorerBaseForChainId(chainId: number | undefined): string {
  const id = Number(chainId);
  if (!Number.isFinite(id) || id <= 0) return "https://etherscan.io";

  const byChainId: Record<number, string> = {
    1: "https://etherscan.io",
    11155111: "https://sepolia.etherscan.io",
    8453: "https://basescan.org",
    84532: "https://sepolia.basescan.org",
    137: "https://polygonscan.com",
    80002: "https://amoy.polygonscan.com",
    56: "https://bscscan.com",
    97: "https://testnet.bscscan.com",
    10: "https://optimistic.etherscan.io",
    11155420: "https://sepolia-optimism.etherscan.io",
    42161: "https://arbiscan.io",
    421614: "https://sepolia.arbiscan.io",
    43114: "https://snowtrace.io",
    43113: "https://testnet.snowtrace.io",
    324: "https://explorer.zksync.io",
    59144: "https://lineascan.build",
    534352: "https://scrollscan.com",
    5000: "https://mantlescan.xyz",
    5003: "https://sepolia.mantlescan.xyz",
  };

  return byChainId[id] || "https://etherscan.io";
}

export function svgFromData(data: CertSvgData, embedSignature = true): string {
  const parsedDate = data?.date ? new Date(data.date) : null;
  const displayDate =
    parsedDate && !Number.isNaN(parsedDate.getTime())
      ? parsedDate.toLocaleDateString()
      : new Date().toLocaleDateString();
  const displayIssuer = (data.issuerName || "").trim() || "Verified Issuer";
  const issuerWallet = normalizedWalletAddress(data.issuerWallet);
  const issuerLink =
    normalizedHttpUrl(data.issuerAuthorityUrl) ||
    (issuerWallet ? `${explorerBaseForChainId(data.issuerChainId)}/address/${issuerWallet}` : "");
  const issuerLinkLabel = issuerWallet ? compactWalletLabel(issuerWallet) : "View issuer profile";
  const issuerLinkTag = issuerLink
    ? `<a href='${escapeXml(issuerLink)}' target='_blank' rel='noopener noreferrer'><text x='0' y='40' font-family='"Inter", monospace' font-size='12' fill='#93c5fd' text-decoration='underline'>${escapeXml(issuerLinkLabel)}</text></a>`
    : "";

  const signatureTag =
    embedSignature && data?.signature
      ? `<image href='${data.signature}' x='880' y='550' width='220' height='140' preserveAspectRatio='xMidYMid meet' opacity='0.9' />`
      : '';

  return `
    <svg xmlns='http://www.w3.org/2000/svg' width='1200' height='800' viewBox='0 0 1200 800'>
      <defs>
        <linearGradient id='bgGrid' x1='0' x2='100%' y1='0' y2='100%'>
          <stop offset='0%' stop-color='#0B0F19' />
          <stop offset='50%' stop-color='#111827' />
          <stop offset='100%' stop-color='#0f172a' />
        </linearGradient>
        <linearGradient id='accent' x1='0' x2='100%' y1='0' y2='100%'>
          <stop offset='0%' stop-color='#3b82f6' />
          <stop offset='50%' stop-color='#8b5cf6' />
          <stop offset='100%' stop-color='#d946ef' />
        </linearGradient>
        <pattern id='grid' width='40' height='40' patternUnits='userSpaceOnUse'>
          <path d='M 40 0 L 0 0 0 40' fill='none' stroke='#ffffff' stroke-opacity='0.03' stroke-width='1'/>
        </pattern>
        <filter id='glow' x='-20%' y='-20%' width='140%' height='140%'>
          <feGaussianBlur stdDeviation='15' result='blur' />
          <feComposite in='SourceGraphic' in2='blur' operator='over' />
        </filter>
      </defs>

      <rect width='1200' height='800' fill='url(#bgGrid)' />
      <rect width='1200' height='800' fill='url(#grid)' />

      <ellipse cx='600' cy='0' rx='800' ry='300' fill='url(#accent)' opacity='0.15' filter='url(#glow)' />
      <ellipse cx='1200' cy='800' rx='500' ry='300' fill='#3b82f6' opacity='0.1' filter='url(#glow)' />

      <rect x='30' y='30' width='1140' height='740' fill='none' stroke='url(#accent)' stroke-width='3' stroke-opacity='0.7' rx='16' />
      <rect x='40' y='40' width='1120' height='720' fill='none' stroke='#374151' stroke-width='1' rx='12' />

      <g stroke='url(#accent)' stroke-width='4' fill='none' stroke-linecap='square'>
        <path d='M20 60 L20 20 L60 20' />
        <path d='M1180 60 L1180 20 L1140 20' />
        <path d='M20 740 L20 780 L60 780' />
        <path d='M1180 740 L1180 780 L1140 780' />
      </g>

      <g transform='translate(600,140)' stroke='url(#accent)' stroke-width='2' fill='none'>
        <polygon points='0,-35 30,-17 30,17 0,35 -30,17 -30,-17' fill='rgba(139, 92, 246, 0.1)' />
        <circle cx='0' cy='0' r='10' fill='url(#accent)' />
      </g>

      <g transform='translate(1010,120)' opacity='0.9'>
        <rect x='-138' y='-22' width='276' height='44' rx='22' fill='rgba(59, 130, 246, 0.14)' stroke='rgba(96, 165, 250, 0.45)' />
        <circle cx='-112' cy='0' r='9' fill='rgba(16, 185, 129, 0.18)' stroke='#34d399' />
        <path d='M -116 0 L -112 4 L -106 -4' stroke='#34d399' stroke-width='2' fill='none' stroke-linecap='round' stroke-linejoin='round' />
        <text x='-96' y='5' font-family='"Inter", sans-serif' font-size='13' font-weight='600' fill='#bfdbfe' letter-spacing='1'>On-chain verified</text>
      </g>

      <text x='600' y='340' text-anchor='middle' font-family='"Inter", sans-serif' font-size='${titleFontSize(data.title || '')}' font-weight='800' fill='#f3f4f6' ${clamp(data.title || 'Certificate', titleFontSize(data.title || ''), 1080)}>${escapeXml(data.title || 'Certificate')}</text>
      <text x='600' y='420' text-anchor='middle' font-family='"Inter", sans-serif' font-size='20' fill='#6b7280'>PROUDLY AWARDED TO</text>
      <text x='600' y='480' text-anchor='middle' font-family='"Inter", sans-serif' font-size='${(data.recipient || '').length > 28 ? 36 : 48}' font-weight='700' fill='#60a5fa' ${clamp(data.recipient || '', (data.recipient || '').length > 28 ? 36 : 48, 900)}>${escapeXml(data.recipient || 'Recipient Name')}</text>

      <text x='600' y='550' text-anchor='middle' font-family='"Inter", sans-serif' font-size='18' fill='#9ca3af' ${clamp(data.description || '', 18, 1000)}>${escapeXml(data.description || '')}</text>

      <g transform='translate(100, 680)'>
        <text x='0' y='0' font-family='"Inter", sans-serif' font-size='11' font-weight='600' fill='#6b7280' letter-spacing='2'>ISSUED ON</text>
        <text x='0' y='20' font-family='"Inter", monospace' font-size='13' fill='#e5e7eb'>${escapeXml(displayDate)}</text>
        <text x='220' y='0' font-family='"Inter", sans-serif' font-size='11' font-weight='600' fill='#6b7280' letter-spacing='2'>COMMITMENT HASH</text>
        <text x='220' y='20' font-family='"Inter", monospace' font-size='12' fill='#a78bfa'>${data.commitmentHash ? escapeXml(data.commitmentHash.substring(0, 28)) + '...' : 'PENDING BLOCKCHAIN REGISTRY'}</text>
      </g>

      <g transform='translate(1100, 680)' text-anchor='end'>
        <text x='0' y='0' font-family='"Inter", sans-serif' font-size='11' font-weight='600' fill='#6b7280' letter-spacing='2'>ISSUING AUTHORITY</text>
        <text x='0' y='20' font-family='"Inter", sans-serif' font-size='14' font-weight='600' fill='#e5e7eb'>${escapeXml(displayIssuer)}</text>
        ${issuerLinkTag}
      </g>

      ${signatureTag}

      <text x='600' y='732' text-anchor='middle' font-family='"Inter", sans-serif' font-size='12' letter-spacing='2' fill='#64748b'>SECURED BY CERTISURE</text>
      <rect x='100' y='760' width='1000' height='4' fill='url(#accent)' rx='2' opacity='0.5' />

    </svg>
  `;
}
