import { callLLM } from "./llm.service";

export interface FormAssistInput {
  prompt: string;
  current?: {
    title?: string;
    recipient?: string;
    description?: string;
    issuerName?: string;
    claimType?: string;
    claimId?: string;
    date?: string;
  };
}

export interface FormAssistOutput {
  suggestion: {
    title?: string;
    recipient?: string;
    description?: string;
    issuerName?: string;
    claimType?: string;
    claimId?: string;
    date?: string;
  };
  notes: string[];
  confidence: number;
}

const FORM_ASSIST_SYSTEM_PROMPT = `
You are a certificate form assistant.

Extract and improve certificate form fields from user intent.
Return JSON only:
{
  "suggestion": {
    "title": "string",
    "recipient": "string",
    "description": "string",
    "issuerName": "string",
    "claimType": "string",
    "claimId": "string",
    "date": "YYYY-MM-DDTHH:mm"
  },
  "notes": ["string"],
  "confidence": 0-100
}

Rules:
- Only include fields you can infer safely.
- Keep claimType short (e.g., education, employment, skill, compliance, award).
- If date is missing, omit it.
- No markdown. JSON only.
`;

export async function assistCertificateForm(
  input: FormAssistInput,
): Promise<FormAssistOutput> {
  const prompt = `
User intent:
${input.prompt}

Current form values:
${JSON.stringify(input.current || {}, null, 2)}
`;

  try {
    const llmResult = await callLLM(FORM_ASSIST_SYSTEM_PROMPT, prompt);
    return sanitizeOutput(llmResult, input.current);
  } catch {
    return deterministicAssist(input);
  }
}

function sanitizeOutput(
  candidate: any,
  current?: FormAssistInput["current"],
): FormAssistOutput {
  const suggestion = {
    title: cleanText(candidate?.suggestion?.title),
    recipient: cleanText(candidate?.suggestion?.recipient),
    description: cleanText(candidate?.suggestion?.description),
    issuerName: cleanText(candidate?.suggestion?.issuerName),
    claimType: cleanText(candidate?.suggestion?.claimType)?.toLowerCase(),
    claimId: cleanText(candidate?.suggestion?.claimId),
    date: cleanText(candidate?.suggestion?.date),
  };

  const notes = Array.isArray(candidate?.notes)
    ? candidate.notes.filter((n: unknown): n is string => typeof n === "string").slice(0, 6)
    : [];

  const llmConfidence = Number(candidate?.confidence);
  const { confidenceCap, qualityNotes } = evaluateFormQuality({
    ...current,
    ...removeEmptyFields(suggestion),
  });
  const confidence = Number.isFinite(llmConfidence)
    ? Math.max(0, Math.min(confidenceCap, Math.round(llmConfidence)))
    : confidenceCap;

  return {
    suggestion: removeEmptyFields(suggestion),
    notes: [...notes, ...qualityNotes].slice(0, 8),
    confidence,
  };
}

function deterministicAssist(input: FormAssistInput): FormAssistOutput {
  const text = `${input.prompt} ${JSON.stringify(input.current || {})}`.toLowerCase();
  const suggestion: FormAssistOutput["suggestion"] = {};
  const notes: string[] = [];

  if (!input.current?.title) {
    const inferredTitle = inferTitleFromPrompt(input.prompt);
    if (inferredTitle) suggestion.title = inferredTitle;
  }

  if (!input.current?.claimType) {
    suggestion.claimType = inferClaimType(text);
  }

  if (!input.current?.description && input.prompt.trim()) {
    suggestion.description = input.prompt.trim();
  }

  const recipient = extractNamedValue(input.prompt, "recipient");
  if (!input.current?.recipient && recipient) {
    suggestion.recipient = recipient;
  }

  const issuer = extractNamedValue(input.prompt, "issuer");
  if (!input.current?.issuerName && issuer) {
    suggestion.issuerName = issuer;
  }

  if (!suggestion.recipient) {
    notes.push("Recipient is not clearly identified.");
  }
  if (!suggestion.issuerName && !input.current?.issuerName) {
    notes.push("Issuer name may still be needed.");
  }

  const merged = { ...input.current, ...suggestion };
  const { confidenceCap, qualityNotes } = evaluateFormQuality(merged);

  return {
    suggestion,
    notes: [...notes, ...qualityNotes].slice(0, 8),
    confidence: Math.min(60, confidenceCap),
  };
}

function inferTitleFromPrompt(prompt: string): string | undefined {
  const cleanPrompt = prompt.trim();
  if (!cleanPrompt) return undefined;
  if (cleanPrompt.length <= 64) {
    return cleanPrompt.replace(/\.$/, "");
  }
  return `${cleanPrompt.slice(0, 61).trim()}...`;
}

function inferClaimType(text: string): string {
  if (/university|student|degree|course|education/.test(text)) return "education";
  if (/employee|employment|internship|role|company/.test(text)) return "employment";
  if (/skill|training|assessment|exam|workshop/.test(text)) return "skill";
  if (/compliance|iso|audit|regulation|policy/.test(text)) return "compliance";
  if (/award|recognition|winner|honor|merit/.test(text)) return "award";
  return "certificate";
}

function extractNamedValue(prompt: string, field: "recipient" | "issuer"): string | undefined {
  const pattern = field === "recipient"
    ? /\brecipient(?:\s+name)?\s*(?:is|:)\s*([a-z0-9 .,'-]{2,80})/i
    : /\bissuer(?:\s+name)?\s*(?:is|:)\s*([a-z0-9 .,'-]{2,80})/i;

  const match = prompt.match(pattern);
  return match?.[1]?.trim();
}

function cleanText(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const cleaned = value.trim();
  return cleaned ? cleaned : undefined;
}

function removeEmptyFields<T extends Record<string, unknown>>(value: T): T {
  const out = {} as T;
  for (const [key, fieldValue] of Object.entries(value)) {
    if (fieldValue !== undefined && fieldValue !== null && fieldValue !== "") {
      (out as any)[key] = fieldValue;
    }
  }
  return out;
}

function evaluateFormQuality(data: FormAssistInput["current"] | undefined): {
  confidenceCap: number;
  qualityNotes: string[];
} {
  if (!data) {
    return { confidenceCap: 40, qualityNotes: ["Form data is missing or incomplete."] };
  }

  const requiredFields: Array<keyof NonNullable<FormAssistInput["current"]>> = [
    "title",
    "recipient",
    "description",
    "issuerName",
  ];

  let score = 100;
  const qualityNotes: string[] = [];

  for (const field of requiredFields) {
    const value = (data[field] || "").trim();
    if (!value) {
      score -= 18;
      qualityNotes.push(`${field} is missing.`);
      continue;
    }

    if (value.length < 3) {
      score -= 16;
      qualityNotes.push(`${field} looks too short.`);
    } else if (value.length < 6) {
      score -= 8;
    }

    if (looksLikeGarbage(value)) {
      score -= 28;
      qualityNotes.push(`${field} appears low quality or random.`);
    }

    if (hasPlaceholderText(value)) {
      score -= 32;
      qualityNotes.push(`${field} contains placeholder or non-credible text.`);
    }
  }

  if (data.claimType && looksLikeGarbage(data.claimType)) {
    score -= 10;
    qualityNotes.push("claimType appears invalid.");
  }

  const title = (data.title || "").trim().toLowerCase();
  if (title && /^(certificate|certificate of|compliance|award)$/i.test(title)) {
    score -= 14;
    qualityNotes.push("title is too generic; add specific context.");
  }
  if (title.startsWith("certificate of") && title.split(/\s+/).length <= 4) {
    score -= 18;
    qualityNotes.push("title is generic; include standard, scope, or achievement.");
  }

  const description = (data.description || "").trim();
  if (description) {
    if (description.length < 12) {
      score -= 12;
      qualityNotes.push("description is too short.");
    }
    if (isGenericCompliment(description)) {
      score -= 30;
      qualityNotes.push("description is generic and not certificate-specific.");
    }
    if (hasSlangOrHype(description)) {
      score -= 35;
      qualityNotes.push("description contains slang/hype and is not formal certificate language.");
    }
  }

  const claimType = (data.claimType || "").trim().toLowerCase();
  if (claimType === "compliance" && description) {
    const complianceSignals = /(iso|audit|regulation|policy|control|requirement|standard|certified)/i;
    if (!complianceSignals.test(description)) {
      score -= 25;
      qualityNotes.push("compliance description lacks audit/standard context.");
    }
  }

  const recipient = (data.recipient || "").trim();
  if (recipient && !looksLikeNameOrOrg(recipient)) {
    score -= 18;
    qualityNotes.push("recipient does not look like a real person or organization.");
  }

  const issuer = (data.issuerName || "").trim();
  if (issuer && !looksLikeNameOrOrg(issuer)) {
    score -= 12;
    qualityNotes.push("issuerName does not look like a real organization/person.");
  }

  if (data.date && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(data.date)) {
    score -= 10;
    qualityNotes.push("date is not in expected format (YYYY-MM-DDTHH:mm).");
  }

  const confidenceCap = Math.max(5, Math.min(90, Math.round(score)));
  return { confidenceCap, qualityNotes };
}

function looksLikeGarbage(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;

  const tooManySymbols = (trimmed.match(/[^a-zA-Z0-9\s.,:'"()/-]/g) || []).length > Math.max(3, trimmed.length * 0.25);
  const repeatedChars = /(.)\1{4,}/.test(trimmed);
  const lowAlphaDensity = ((trimmed.match(/[a-zA-Z]/g) || []).length / trimmed.length) < 0.35;
  const randomPattern = /^[a-zA-Z0-9]{10,}$/.test(trimmed) && !/[aeiouAEIOU]/.test(trimmed);

  return tooManySymbols || repeatedChars || lowAlphaDensity || randomPattern;
}

function hasPlaceholderText(value: string): boolean {
  const lowered = value.toLowerCase();
  const placeholders = [
    "hello world",
    "asdf",
    "qwerty",
    "lorem ipsum",
    "sample",
    "dummy",
    "test",
    "demo",
    "saasdad",
    "foobar",
  ];
  return placeholders.some((p) => lowered.includes(p));
}

function isGenericCompliment(value: string): boolean {
  const lowered = value.toLowerCase();
  const genericPhrases = [
    "you are the best",
    "best ever",
    "great job",
    "awesome",
    "nice work",
  ];
  return genericPhrases.some((p) => lowered.includes(p));
}

function hasSlangOrHype(value: string): boolean {
  const lowered = value.toLowerCase();
  const slangPhrases = [
    "da bomb",
    "you da bomb",
    "bro",
    "lit",
    "fire",
    "yo",
    "cool stuff",
    "super awesome",
  ];
  if (slangPhrases.some((p) => lowered.includes(p))) return true;
  return /\b(you|u)\s+(are|'re)?\s*(the )?(best|great|awesome)\b/i.test(value);
}

function looksLikeNameOrOrg(value: string): boolean {
  const cleaned = value.replace(/[^a-zA-Z0-9\s.&'-]/g, " ").trim();
  if (!cleaned) return false;
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length < 2) return false;

  const stopwords = new Set(["hello", "world", "test", "dummy", "sample", "best"]);
  const meaningfulWords = words.filter((w) => w.length >= 2 && !stopwords.has(w.toLowerCase()));
  return meaningfulWords.length >= 2;
}
