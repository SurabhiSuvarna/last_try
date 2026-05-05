import type { ChatMessage } from "../services/certAgentApi";
import type { CertSvgData } from "./certificateSvg";

interface FieldLike {
  key: string;
  label: string;
  value?: unknown;
}

interface PreviewSchema {
  title?: string;
  use_case?: string;
  fields?: FieldLike[];
}

function normalizeToken(value: string): string {
  return value
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function fieldValueToString(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }
  if (Array.isArray(value)) {
    return value
      .map((entry) => (entry === null || entry === undefined ? "" : String(entry).trim()))
      .filter(Boolean)
      .join(", ");
  }
  if (typeof value === "string") {
    return value.trim();
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return "";
    }
  }
  return "";
}

function pickFieldValue(
  fields: FieldLike[],
  includeTokens: string[],
  excludeTokens: string[] = [],
): string {
  const includes = includeTokens.map(normalizeToken).filter(Boolean);
  const excludes = excludeTokens.map(normalizeToken).filter(Boolean);

  let bestValue = "";
  let bestScore = 0;

  for (const field of fields) {
    const rawValue = fieldValueToString(field.value);
    if (!rawValue) continue;

    const key = normalizeToken(field.key || "");
    const label = normalizeToken(field.label || "");
    const haystack = `${key} ${label}`.trim();

    if (!haystack) continue;
    if (excludes.some((token) => token && haystack.includes(token))) continue;

    let score = 0;
    for (const token of includes) {
      if (!token) continue;
      if (key === token || label === token) {
        score += 10;
      } else {
        if (key.includes(token)) score += 7;
        if (label.includes(token)) score += 6;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestValue = rawValue;
    }
  }

  return bestValue;
}

function splitRecipientNames(value: string): string[] {
  return value
    .replace(/\bplus\b/gi, ",")
    .replace(/\s+and\s+/gi, ",")
    .split(",")
    .map((name) => name.trim())
    .filter((name) => name.length > 1)
    .filter((name) => !/^(the|recipients?|recipient|students?|employees?)$/i.test(name));
}

function dedupeCaseInsensitive(values: string[]): string[] {
  const seen = new Set<string>();
  const unique: string[] = [];

  for (const value of values) {
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(value);
  }

  return unique;
}

function extractRecipientsFromText(text: string): string {
  const candidates: string[] = [];

  const beforeRecipientPhrase = text.match(/\b([a-z0-9 .,'&-]{2,120}?)\s+are\s+the\s+recipients?\b/i);
  if (beforeRecipientPhrase?.[1]) {
    candidates.push(beforeRecipientPhrase[1]);
  }

  const afterRecipientPhrase = text.match(/\brecipients?\s*(?:are|is|:)\s*([^\n.]{2,140})/i);
  if (afterRecipientPhrase?.[1]) {
    candidates.push(afterRecipientPhrase[1]);
  }

  const awardedTo = text.match(/\bawarded\s+to\s+([^\n.]{2,140})/i);
  if (awardedTo?.[1]) {
    candidates.push(awardedTo[1]);
  }

  const scoredNames = Array.from(text.matchAll(/\b([a-z][a-z0-9 .,'-]{1,60}?)\s+scored\s+\d+/gi)).map((match) => match[1]);
  if (scoredNames.length > 0) {
    candidates.push(scoredNames.join(", "));
  }

  for (const candidate of candidates) {
    const cleaned = candidate
      .replace(/\band\s+they\b.*$/i, "")
      .replace(/\bwho\b.*$/i, "")
      .replace(/[.;]$/, "")
      .trim();

    if (!cleaned) continue;
    const names = dedupeCaseInsensitive(splitRecipientNames(cleaned));
    if (names.length > 0) {
      return names.join(", ");
    }
  }

  return "";
}

function extractIssuerFromText(text: string): string {
  const byName = text.match(/\bunder\s+the\s+name\s+of\s+([a-z0-9 .,'&-]{2,80})/i);
  if (byName?.[1]) return byName[1].trim();

  const explicit = text.match(
    /\b(?:issuer|issuing authority|organization|institution|company|provider|awarding body)\s*(?:is|:)\s*([a-z0-9 .,'&-]{2,80})/i,
  );
  if (explicit?.[1]) return explicit[1].trim();

  const classified = text.match(/\b([a-z0-9 .,'&-]{2,80})\s+is\s+a\s+(?:training provider|institution|company|organization)/i);
  if (classified?.[1]) return classified[1].trim();

  return "";
}

function normalizeDateInput(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString();
  }

  return "";
}

function extractDateFromText(text: string): string {
  const iso = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (iso?.[1]) {
    return normalizeDateInput(iso[1]);
  }

  const slash = text.match(/\b(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b/);
  if (slash?.[1]) {
    return normalizeDateInput(slash[1]);
  }

  const month = text.match(/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+\d{1,2},?\s+20\d{2}\b/i);
  if (month?.[0]) {
    return normalizeDateInput(month[0]);
  }

  return "";
}

function normalizeWalletAddress(value: string): string {
  const wallet = value.trim();
  return /^0x[a-fA-F0-9]{40}$/.test(wallet) ? wallet : "";
}

function extractWalletFromText(text: string): string {
  const match = text.match(/\b0x[a-fA-F0-9]{40}\b/);
  return match ? normalizeWalletAddress(match[0]) : "";
}

function normalizeHttpUrl(value: string): string {
  const raw = value.trim();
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

function extractUrlFromText(text: string): string {
  const match = text.match(/\bhttps?:\/\/[^\s)]+/i);
  return match ? normalizeHttpUrl(match[0]) : "";
}

function normalizeChainId(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return Math.trunc(value);
  }
  if (typeof value === "string") {
    const trimmed = value.trim().toLowerCase();
    if (!trimmed) return undefined;

    if (/^0x[0-9a-f]+$/.test(trimmed)) {
      const parsedHex = Number.parseInt(trimmed, 16);
      return Number.isFinite(parsedHex) && parsedHex > 0 ? parsedHex : undefined;
    }

    const parsed = Number.parseInt(trimmed, 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;

    const knownNames: Record<string, number> = {
      ethereum: 1,
      mainnet: 1,
      sepolia: 11155111,
      base: 8453,
      "base sepolia": 84532,
      polygon: 137,
      amoy: 80002,
      bsc: 56,
      optimism: 10,
      arbitrum: 42161,
      avalanche: 43114,
      linea: 59144,
      scroll: 534352,
      mantle: 5000,
    };
    return knownNames[trimmed];
  }
  return undefined;
}

function extractChainIdFromText(text: string): number | undefined {
  const explicit = text.match(/\bchain(?:\s+id)?\s*(?:is|:)?\s*(0x[0-9a-fA-F]+|\d{1,10})\b/i);
  if (explicit?.[1]) return normalizeChainId(explicit[1]);

  const network = text.match(/\b(ethereum|mainnet|sepolia|base(?:\s+sepolia)?|polygon|amoy|bsc|optimism|arbitrum|avalanche|linea|scroll|mantle)\b/i);
  if (network?.[1]) return normalizeChainId(network[1].toLowerCase());

  return undefined;
}

export function deriveCertificatePreviewData(params: {
  schema?: PreviewSchema | null;
  messages?: ChatMessage[];
  fallbackIssuerName?: string;
  fallbackIssuerWallet?: string;
  fallbackIssuerChainId?: number;
  fallbackDate?: string;
}): CertSvgData {
  const {
    schema,
    messages = [],
    fallbackIssuerName = "",
    fallbackIssuerWallet = "",
    fallbackIssuerChainId,
    fallbackDate = new Date().toISOString(),
  } = params;

  const fields = schema?.fields || [];

  const recipientFromSchema = pickFieldValue(
    fields,
    ["recipient", "recipient name", "awardee", "student", "learner", "employee", "candidate", "trainee"],
    ["issuer", "organization", "company", "institution", "course", "title", "certificate"],
  );

  const descriptionFromSchema =
    schema?.use_case ||
    pickFieldValue(fields, ["description", "purpose", "summary", "course", "achievement", "details"]);

  const dateFromSchema = pickFieldValue(
    fields,
    ["issue date", "issued on", "issued", "awarded on", "date", "completion date", "completion"],
    ["expiry", "expires", "valid from", "valid until", "duration"],
  );

  const issuerFromSchema = pickFieldValue(
    fields,
    ["issuer", "issuing authority", "awarding body", "organization", "institution", "company", "provider"],
    ["recipient", "student", "learner", "employee", "candidate", "course"],
  );
  const issuerWalletFromSchema = pickFieldValue(
    fields,
    ["issuer wallet", "wallet address", "issuer address", "wallet", "address", "issuer_account"],
    ["recipient", "student", "learner", "employee", "course", "score"],
  );
  const issuerAuthorityUrlFromSchema = pickFieldValue(
    fields,
    ["issuer url", "issuer website", "authority url", "organization url", "website", "profile url", "profile link"],
    ["recipient", "course", "score", "certificate"],
  );
  const issuerChainIdFromSchema =
    normalizeChainId(
      pickFieldValue(
        fields,
        ["chain id", "network id", "chain", "network", "blockchain", "issuer chain"],
        ["recipient", "course", "score", "wallet", "address", "certificate"],
      ),
    ) ||
    schema?.fields
      ?.map((field) => normalizeChainId(field.value))
      .find((value): value is number => typeof value === "number");

  let recipientFromMessages = "";
  let issuerFromMessages = "";
  let issuerWalletFromMessages = "";
  let issuerAuthorityUrlFromMessages = "";
  let issuerChainIdFromMessages: number | undefined;
  let dateFromMessages = "";

  for (const message of [...messages].reverse()) {
    if (message.role !== "user") continue;

    if (!recipientFromMessages) {
      recipientFromMessages = extractRecipientsFromText(message.content);
    }
    if (!issuerFromMessages) {
      issuerFromMessages = extractIssuerFromText(message.content);
    }
    if (!issuerWalletFromMessages) {
      issuerWalletFromMessages = extractWalletFromText(message.content);
    }
    if (!issuerAuthorityUrlFromMessages) {
      issuerAuthorityUrlFromMessages = extractUrlFromText(message.content);
    }
    if (!issuerChainIdFromMessages) {
      issuerChainIdFromMessages = extractChainIdFromText(message.content);
    }
    if (!dateFromMessages) {
      dateFromMessages = extractDateFromText(message.content);
    }

    if (
      recipientFromMessages &&
      issuerFromMessages &&
      issuerWalletFromMessages &&
      issuerAuthorityUrlFromMessages &&
      issuerChainIdFromMessages &&
      dateFromMessages
    ) break;
  }

  const normalizedDate =
    normalizeDateInput(dateFromSchema) ||
    normalizeDateInput(dateFromMessages) ||
    normalizeDateInput(fallbackDate) ||
    new Date().toISOString();

  return {
    title: schema?.title || "",
    recipient: recipientFromSchema || recipientFromMessages || "",
    description: descriptionFromSchema || "",
    date: normalizedDate,
    issuerName: issuerFromSchema || issuerFromMessages || fallbackIssuerName,
    issuerWallet:
      normalizeWalletAddress(issuerWalletFromSchema) ||
      normalizeWalletAddress(issuerWalletFromMessages) ||
      normalizeWalletAddress(fallbackIssuerWallet),
    issuerAuthorityUrl:
      normalizeHttpUrl(issuerAuthorityUrlFromSchema) ||
      normalizeHttpUrl(issuerAuthorityUrlFromMessages),
    issuerChainId: issuerChainIdFromSchema || issuerChainIdFromMessages || normalizeChainId(fallbackIssuerChainId),
  };
}
