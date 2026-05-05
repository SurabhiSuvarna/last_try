import { callLLM } from "./llm.service";
import { FIELD_SYNONYMS } from "../utils/fieldSynonyms";
import { normalize } from "../utils/normalize";

const SYSTEM_PROMPT = `
You interpret natural-language user messages during certificate field mapping review.

Extract values for missing fields, even when phrasing is conversational.

Return JSON:

{
  "confirm_mapping": boolean,
  "global_values": {
      "field_name": "value"
  }
}

Rules:
- Map plain language to canonical field names in missingFields.
- Extract only values supported by the message (no guessing).
- Return keys only from missingFields.
- Preserve date text exactly as stated.
- Do not hallucinate.
- Do not explain.
`;

export async function interpretMappingMessage(
  message: string,
  missingFields: string[]
) {
  const prompt = `
Missing required fields:
${missingFields.join(", ")}

User message:
${message}

Examples:
- "institution name is Aysheri University and course starts from 1 jan 2025"
  => {"global_values":{"institution_name":"Aysheri University","start_date":"1 jan 2025"}}
- "signed by my wallet"
  => {"global_values":{}}
`;

  try {
    const result = await callLLM(SYSTEM_PROMPT, prompt);
    const values = sanitizeGlobalValues(result?.global_values, missingFields);
    if (Object.keys(values).length > 0) {
      return {
        confirm_mapping: !!result?.confirm_mapping,
        global_values: values,
      };
    }
  } catch {
    // fall through to deterministic resolver
  }

  const fallbackValues = extractValuesHeuristically(message, missingFields);
  return {
    confirm_mapping: /confirm|proceed|yes/i.test(message),
    global_values: fallbackValues,
  };
}

function sanitizeGlobalValues(
  candidate: unknown,
  missingFields: string[],
): Record<string, string> {
  if (!candidate || typeof candidate !== "object") {
    return {};
  }

  const out: Record<string, string> = {};
  for (const field of missingFields) {
    const value = (candidate as Record<string, unknown>)[field];
    if (typeof value === "string" && value.trim()) {
      out[field] = value.trim();
    }
  }
  return out;
}

function extractValuesHeuristically(
  message: string,
  missingFields: string[],
): Record<string, string> {
  const out: Record<string, string> = {};
  const segments = message
    .split(/\n|,|;|\band\b/gi)
    .map((part) => part.trim())
    .filter(Boolean);

  for (const field of missingFields) {
    const aliases = [field, ...(FIELD_SYNONYMS[field] ?? [])];
    const dateValue = extractDateLikeValue(field, message);
    if (dateValue) {
      out[field] = dateValue;
      continue;
    }

    for (const segment of segments) {
      const normalizedSegment = normalize(segment);
      const hit = aliases.some((alias) =>
        normalizedSegment.includes(normalize(alias)),
      );
      if (!hit) continue;

      const extracted = extractValueFromSegment(segment);
      if (extracted) {
        out[field] = extracted;
        break;
      }
    }
  }

  return out;
}

function extractDateLikeValue(field: string, text: string): string | undefined {
  const isStartField = /start|valid_from|issue_date/.test(field);
  const isEndField = /end|valid_until|expiry|date_awarded/.test(field);

  const startMatch = text.match(
    /\b(?:start(?:s)?(?:\s+date)?|starts?\s+from|from|valid from|effective from|issued? on)\b[:\s-]*([a-z0-9,\-/ ]{4,40})/i,
  );
  const endMatch = text.match(
    /\b(?:end(?:\s+date)?|ends?\s+on|until|to|valid until|expires?\s+on|awarded on)\b[:\s-]*([a-z0-9,\-/ ]{4,40})/i,
  );

  if (isStartField && startMatch?.[1]) return startMatch[1].trim();
  if (isEndField && endMatch?.[1]) return endMatch[1].trim();
  return undefined;
}

function extractValueFromSegment(segment: string): string | undefined {
  const colonSplit = segment.split(":");
  if (colonSplit.length > 1) {
    const value = colonSplit.slice(1).join(":").trim();
    if (value) return value;
  }

  const matcher =
    /\b(?:is|are|was|were|as|from|on|to|starts?\s+from|begins?\s+on|signed by)\b\s+(.+)/i;
  const match = segment.match(matcher);
  if (match?.[1]) {
    return match[1].trim();
  }

  return undefined;
}
