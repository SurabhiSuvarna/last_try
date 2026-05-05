import Groq from "groq-sdk";
import { loadBackendEnv } from "../utils/loadBackendEnv";

loadBackendEnv();

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

export interface ChatMessage {
    role: "user" | "assistant";
    content: string;
}

export interface DynamicFieldDefinition {
    key: string;
    label: string;
    type: "string" | "number" | "date" | "boolean" | "enum";
    required: boolean;
    value?: string | number | boolean | null;
    options?: string[];           // for enum type
    description?: string;
    warning?: string;             // content intelligence warning
    suggested_value?: string | number | boolean;
}

export interface MissingRequiredFieldInsight {
    key: string;
    label: string;
    type: "string" | "number" | "date" | "boolean" | "enum";
    reason: string;
    prompt: string;
    suggested_value?: string | number | boolean;
}

export interface FieldSuggestionInsight {
    key: string;
    label: string;
    suggested_value: string | number | boolean;
    reason: string;
}

export interface SchemaIntelligence {
    completion: {
        required_total: number;
        required_filled: number;
        percent: number;
    };
    missing_required_fields: MissingRequiredFieldInsight[];
    suggestions: FieldSuggestionInsight[];
    next_question: string;
}

export interface DynamicCertificateSchema {
    title: string;
    category: string;
    use_case: string;
    layout: {
        style: string;
        orientation: "portrait" | "landscape";
    };
    validity: {
        mode: "no_expiry" | "fixed_window" | "relative_duration";
        duration_days?: number;
        rationale: string;
    };
    fields: DynamicFieldDefinition[];
    warnings: string[];
    content_intelligence: {
        suggested_issuer_claim: string;
        ambiguity_flags: string[];
        weak_claim_flags: string[];
    };
    confidence: number;           // 0–100 readiness for publish
    intelligence?: SchemaIntelligence;
}

export interface CertificateChatResponse {
    reply: string;
    phase: "discovery" | "design" | "content" | "confirm" | "done";
    schema?: DynamicCertificateSchema;
}

const SYSTEM_PROMPT = `You are "Certisure Certificate Architect", an expert AI agent that helps issuers design and create blockchain-verifiable digital certificates.

Your mission is to guide the issuer through 4 phases:

**PHASE 1: DISCOVERY**
Ask 2-3 targeted questions to understand:
- What is being certified? (achievement, employment, skill, compliance, award)
- Who is the issuer and what is their domain?
- Who are the recipients and what is the purpose?

**PHASE 2: DESIGN**
Based on discovery answers, propose a DYNAMIC schema tailored to this specific use case.
- Do NOT use a generic/static form — invent the right field structure for this domain
- Suggest mandatory vs optional fields appropriate to the certificate type
- Recommend layout (portrait for formal certs, landscape for awards/skills)
- Define validity logic (no_expiry for certifications, fixed_window for compliance)

**PHASE 3: CONTENT INTELLIGENCE**
For each field in the schema:
- Suggest the best value or format
- Flag ambiguous or weak claims with a warning
- Highlight if issuer authority is unclear or the claim cannot be verified

**PHASE 4: CONFIRM**
Present the complete schema. Ask the user to confirm or adjust.
Say "SCHEMA_READY" as the last word when the user has confirmed and the schema is complete.

--- OUTPUT FORMAT ---
ALWAYS respond in this exact JSON format (no markdown outside the json block):

{
  "reply": "Your conversational message to the issuer",
  "phase": "discovery|design|content|confirm|done",
  "schema": {
    "title": "Full certificate title",
    "category": "education|employment|skill|compliance|award|other",
    "use_case": "Short description of the use case",
    "layout": {
      "style": "formal|modern|minimal|decorative",
      "orientation": "portrait|landscape"
    },
    "validity": {
      "mode": "no_expiry|fixed_window|relative_duration",
      "duration_days": null,
      "rationale": "Why this validity mode fits"
    },
    "fields": [
      {
        "key": "camelCase_field_key",
        "label": "Human-readable label",
        "type": "string|number|date|boolean|enum",
        "required": true,
        "value": null,
        "options": null,
        "description": "What this field captures",
        "warning": null
      }
    ],
    "warnings": [],
    "content_intelligence": {
      "suggested_issuer_claim": "The issuer claims...",
      "ambiguity_flags": [],
      "weak_claim_flags": []
    },
    "confidence": 0
  }
}

Rules:
- schema can be null during discovery phase
- Fields must be SPECIFIC to this domain — invent fields like "bootcamp_cohort", "iso_standard_version", "gpa_achieved", NOT generic "custom_field_1"
- confidence: 0 during discovery, grows as fields are filled, reaches 100 only when user confirms
- Keep reply concise (2-3 sentences max per turn)
- Never expose JSON schema to user in the reply text — it goes in the schema field only`;

function extractJSON(text: string): any {
    // Try direct parse
    try {
        return JSON.parse(text);
    } catch {/* continue */ }

    // Try stripping markdown fences
    const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (fenceMatch) {
        try { return JSON.parse(fenceMatch[1].trim()); } catch {/* continue */ }
    }

    // Try finding first { ... } block
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start !== -1 && end !== -1 && end > start) {
        try { return JSON.parse(text.slice(start, end + 1)); } catch {/* continue */ }
    }

  return null;
}

function normalizeSpace(text: string): string {
    return text.replace(/\s+/g, " ").trim();
}

function splitRecipientNames(value: string): string[] {
    return value
        .replace(/\bplus\b/gi, ",")
        .replace(/\s+and\s+/gi, ",")
        .split(",")
        .map((entry) => normalizeSpace(entry))
        .filter((entry) => entry.length > 1)
        .filter((entry) => !/^(the|recipients?|recipient)$/i.test(entry));
}

function extractRecipientHint(text: string): string {
    const candidates: string[] = [];

    const beforePhrase = text.match(/\b([a-z0-9 .,'&-]{2,120}?)\s+are\s+the\s+recipients?\b/i);
    if (beforePhrase?.[1]) candidates.push(beforePhrase[1]);

    const afterPhrase = text.match(/\brecipients?\s*(?:are|is|:)\s*([^\n.]{2,120})/i);
    if (afterPhrase?.[1]) candidates.push(afterPhrase[1]);

    const awardPhrase = text.match(/\bawarded\s+to\s+([^\n.]{2,120})/i);
    if (awardPhrase?.[1]) candidates.push(awardPhrase[1]);

    const scoredNames = Array.from(text.matchAll(/\b([a-z][a-z0-9 .,'-]{1,60}?)\s+scored\s+\d+/gi)).map((m) => m[1]);
    if (scoredNames.length > 0) candidates.push(scoredNames.join(", "));

    for (const candidate of candidates) {
        const cleaned = normalizeSpace(
            candidate
                .replace(/\band\s+they\b.*$/i, "")
                .replace(/\bwho\b.*$/i, "")
                .replace(/[.;]$/, ""),
        );
        if (!cleaned) continue;
        const names = splitRecipientNames(cleaned);
        if (names.length > 0) return Array.from(new Set(names.map((n) => n.toLowerCase()))).map((lc) => {
            const original = names.find((n) => n.toLowerCase() === lc);
            return original || lc;
        }).join(", ");
    }

    return "";
}

function extractIssuerHint(text: string): string {
    const underName = text.match(/\bunder\s+the\s+name\s+of\s+([a-z0-9 .,'&-]{2,80})/i);
    if (underName?.[1]) return normalizeSpace(underName[1]);

    const explicit = text.match(/\b(?:issuer|issuing authority|organization|institution|company|provider)\s*(?:is|:)\s*([a-z0-9 .,'&-]{2,80})/i);
    if (explicit?.[1]) return normalizeSpace(explicit[1]);

    const classified = text.match(/\b([a-z0-9 .,'&-]{2,80})\s+is\s+a\s+(?:training provider|institution|company|organization)/i);
    if (classified?.[1]) return normalizeSpace(classified[1]);

    return "";
}

function extractDateHint(text: string): string {
    const iso = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
    if (iso?.[1]) return iso[1];

    const slash = text.match(/\b(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b/);
    if (slash?.[1]) return slash[1];

    const month = text.match(/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+\d{1,2},?\s+20\d{2}\b/i);
    if (month?.[0]) return month[0];

    return "";
}

function messageHasConfirmation(text: string): boolean {
    return /\b(confirm|confirmed|proceed|looks good|no change|publish|go ahead|ok|okay|yes)\b/i.test(text);
}

function cleanCapturedText(value: string): string {
    return normalizeSpace(
        value
            .replace(/^["']+|["']+$/g, "")
            .replace(/[.;]+$/g, ""),
    );
}

function extractCourseHint(text: string): string {
    const patterns = [
        /\b(?:course|program|training|module)\s*(?:name)?\s*(?:is|:)\s*([^\n.]{2,120})/i,
        /\b(?:course|program|training)\s+about\s+([^\n.]{2,120})/i,
        /\bcompletion of\s+(?:the\s+)?([^\n.]{2,120}?)(?:\s+course)?(?:[.,]|$)/i,
    ];

    for (const pattern of patterns) {
        const match = text.match(pattern);
        if (match?.[1]) {
            const cleaned = cleanCapturedText(match[1]);
            if (cleaned.length > 1) return cleaned;
        }
    }

    return "";
}

function extractPurposeHint(text: string): string {
    const patterns = [
        /\b(?:certificate|certification)\s+for\s+([^\n.]{3,140})/i,
        /\bto\s+certify\s+([^\n.]{3,140})/i,
        /\bfor\s+completing\s+([^\n.]{3,140})/i,
    ];

    for (const pattern of patterns) {
        const match = text.match(pattern);
        if (match?.[1]) {
            const cleaned = cleanCapturedText(match[1]);
            if (cleaned.length > 2) return cleaned;
        }
    }

    return "";
}

function extractScoreHint(text: string): string {
    const percent = text.match(/\b(\d{1,3}(?:\.\d+)?)\s*%\b/);
    if (percent?.[1]) return `${percent[1]}%`;

    const scored = text.match(/\b(?:score|scored|marks?|grade|gpa)\s*(?:is|:)?\s*([a-f][+-]?|\d{1,3}(?:\.\d+)?)\b/i);
    if (scored?.[1]) return cleanCapturedText(scored[1].toUpperCase());

    return "";
}

function extractCohortHint(text: string): string {
    const cohort = text.match(/\b(?:cohort|batch|class)\s*(?:is|:|#)?\s*([a-z0-9][a-z0-9 _-]{0,40})\b/i);
    if (!cohort?.[1]) return "";
    return cleanCapturedText(cohort[1]);
}

function extractHoursHint(text: string): string {
    const hours = text.match(/\b(\d{1,4}(?:\.\d+)?)\s*(?:hours?|hrs?)\b/i);
    if (!hours?.[1]) return "";
    return `${hours[1]} hours`;
}

function extractReferenceIdHint(text: string): string {
    const ref = text.match(/\b(?:certificate|credential|license|registration|reference|id)\s*(?:number|no\.?|id)?\s*(?:is|:)\s*([a-z0-9-]{3,40})\b/i);
    if (!ref?.[1]) return "";
    return cleanCapturedText(ref[1].toUpperCase());
}

interface ConversationHints {
    recipient: string;
    issuer: string;
    date: string;
    course: string;
    purpose: string;
    score: string;
    cohort: string;
    hours: string;
    referenceId: string;
    latestUserText: string;
}

interface FieldSuggestionCandidate {
    value: string | number | boolean;
    reason: string;
}

function collectConversationHints(messages: ChatMessage[]): ConversationHints {
    const hints: ConversationHints = {
        recipient: "",
        issuer: "",
        date: "",
        course: "",
        purpose: "",
        score: "",
        cohort: "",
        hours: "",
        referenceId: "",
        latestUserText: "",
    };

    for (const message of [...messages].reverse()) {
        if (message.role !== "user") continue;

        hints.latestUserText = hints.latestUserText || message.content;
        if (!hints.recipient) hints.recipient = extractRecipientHint(message.content);
        if (!hints.issuer) hints.issuer = extractIssuerHint(message.content);
        if (!hints.date) hints.date = extractDateHint(message.content);
        if (!hints.course) hints.course = extractCourseHint(message.content);
        if (!hints.purpose) hints.purpose = extractPurposeHint(message.content);
        if (!hints.score) hints.score = extractScoreHint(message.content);
        if (!hints.cohort) hints.cohort = extractCohortHint(message.content);
        if (!hints.hours) hints.hours = extractHoursHint(message.content);
        if (!hints.referenceId) hints.referenceId = extractReferenceIdHint(message.content);

        if (
            hints.latestUserText &&
            hints.recipient &&
            hints.issuer &&
            hints.date &&
            hints.course &&
            hints.purpose &&
            hints.score &&
            hints.cohort &&
            hints.hours &&
            hints.referenceId
        ) {
            break;
        }
    }

    return hints;
}

function isFieldValuePresent(value: DynamicFieldDefinition["value"]): boolean {
    if (value === null || value === undefined) return false;
    if (typeof value === "string") return value.trim().length > 0;
    return true;
}

function fieldContainsAnyToken(field: DynamicFieldDefinition, tokens: string[]): boolean {
    const searchable = `${field.key} ${field.label}`.toLowerCase();
    return tokens.some((token) => searchable.includes(token.toLowerCase()));
}

function inferSuggestionForField(
    field: DynamicFieldDefinition,
    schema: DynamicCertificateSchema,
    hints: ConversationHints,
): FieldSuggestionCandidate | null {
    const includesAny = (tokens: string[]) => fieldContainsAnyToken(field, tokens);

    if (includesAny(["recipient", "awardee", "student", "learner", "employee", "holder"]) && hints.recipient) {
        return { value: hints.recipient, reason: "Inferred from recipient details in your messages." };
    }

    if (includesAny(["issuer", "issuing authority", "organization", "institution", "company", "provider"]) && hints.issuer) {
        return { value: hints.issuer, reason: "Inferred from issuer details in your messages." };
    }

    if ((field.type === "date" || includesAny(["date", "issued", "awarded", "completion"])) && hints.date) {
        return { value: hints.date, reason: "Detected a date value in your messages." };
    }

    if (includesAny(["course", "program", "training", "module", "subject", "skill"]) && hints.course) {
        return { value: hints.course, reason: "Inferred from course/program context you provided." };
    }

    if (includesAny(["description", "purpose", "summary", "details", "objective", "scope"])) {
        const descriptiveValue = hints.purpose || schema.use_case;
        if (descriptiveValue) {
            return { value: descriptiveValue, reason: "Derived from the stated certificate purpose." };
        }
    }

    if (includesAny(["title", "certificate name", "credential name"]) && schema.title?.trim()) {
        return { value: schema.title.trim(), reason: "Derived from the generated certificate title." };
    }

    if (includesAny(["claim", "issuer statement", "attestation"]) && schema.content_intelligence?.suggested_issuer_claim?.trim()) {
        return {
            value: schema.content_intelligence.suggested_issuer_claim.trim(),
            reason: "Derived from the suggested issuer claim.",
        };
    }

    if (includesAny(["score", "marks", "grade", "gpa", "percentage"]) && hints.score) {
        return { value: hints.score, reason: "Detected assessment score details in your messages." };
    }

    if (includesAny(["cohort", "batch", "class"]) && hints.cohort) {
        return { value: hints.cohort, reason: "Detected a cohort/batch identifier in your messages." };
    }

    if (includesAny(["hours", "duration", "credit", "credits"]) && hints.hours) {
        return { value: hints.hours, reason: "Detected training duration information in your messages." };
    }

    if (includesAny(["id", "reference", "registration", "license", "certificate number", "credential id"]) && hints.referenceId) {
        return { value: hints.referenceId, reason: "Detected a reference identifier in your messages." };
    }

    if (includesAny(["expiry", "expiration", "valid until", "validity"]) && schema.validity.mode === "no_expiry") {
        return { value: "No expiry", reason: "Derived from validity mode in the schema." };
    }

    return null;
}

function buildFieldPrompt(field: DynamicFieldDefinition, suggestedValue?: string | number | boolean): string {
    const fieldLabel = field.label || field.key;
    const tips: string[] = [];

    if (field.type === "date") tips.push("Use YYYY-MM-DD format");
    if (field.type === "number") tips.push("Use a numeric value");
    if (field.type === "boolean") tips.push("Use yes/no or true/false");
    if (field.type === "enum" && Array.isArray(field.options) && field.options.length > 0) {
        tips.push(`Choose one of: ${field.options.join(", ")}`);
    }
    if (suggestedValue !== undefined) {
        tips.push(`Suggested value: ${String(suggestedValue)}`);
    }

    return tips.length > 0
        ? `Please provide ${fieldLabel}. ${tips.join(". ")}.`
        : `Please provide ${fieldLabel}.`;
}

function fillSchemaFieldValue(
    schema: DynamicCertificateSchema,
    tokens: string[],
    nextValue: string,
): void {
    if (!nextValue) return;

    const loweredTokens = tokens.map((token) => token.toLowerCase());
    const target = schema.fields.find((field) => {
        const key = field.key.toLowerCase();
        const label = field.label.toLowerCase();
        const match = loweredTokens.some((token) => key.includes(token) || label.includes(token));
        const hasValue = isFieldValuePresent(field.value);
        return match && !hasValue;
    });

    if (target) {
        target.value = nextValue;
    }
}

function enrichSchemaFromMessages(
    schema: DynamicCertificateSchema,
    messages: ChatMessage[],
    phase: CertificateChatResponse["phase"],
): { schema: DynamicCertificateSchema; phase: CertificateChatResponse["phase"] } {
    const hints = collectConversationHints(messages);

    fillSchemaFieldValue(schema, ["recipient", "awardee", "student", "learner", "employee"], hints.recipient);
    fillSchemaFieldValue(schema, ["issuer", "issuing authority", "organization", "institution", "company", "provider"], hints.issuer);
    fillSchemaFieldValue(schema, ["issued", "issue date", "awarded on", "date", "completion"], hints.date);
    fillSchemaFieldValue(schema, ["course", "program", "training", "module", "subject", "skill"], hints.course);
    fillSchemaFieldValue(schema, ["score", "marks", "grade", "gpa", "percentage"], hints.score);
    fillSchemaFieldValue(schema, ["cohort", "batch", "class"], hints.cohort);
    fillSchemaFieldValue(schema, ["hours", "duration", "credit"], hints.hours);
    fillSchemaFieldValue(schema, ["id", "reference", "registration", "license", "certificate number"], hints.referenceId);

    const suggestionMap = new Map<string, FieldSuggestionCandidate>();
    const suggestions: FieldSuggestionInsight[] = [];

    for (const field of schema.fields) {
        const suggestion = inferSuggestionForField(field, schema, hints);
        if (!suggestion) {
            delete field.suggested_value;
            continue;
        }

        suggestionMap.set(field.key, suggestion);
        if (!isFieldValuePresent(field.value)) {
            field.suggested_value = suggestion.value;
            suggestions.push({
                key: field.key,
                label: field.label,
                suggested_value: suggestion.value,
                reason: suggestion.reason,
            });
        } else {
            delete field.suggested_value;
        }
    }

    const requiredFields = schema.fields.filter((field) => field.required);
    const missingRequiredFields: MissingRequiredFieldInsight[] = requiredFields
        .filter((field) => !isFieldValuePresent(field.value))
        .map((field) => {
            const suggestion = suggestionMap.get(field.key);
            return {
                key: field.key,
                label: field.label,
                type: field.type,
                reason: suggestion
                    ? "Value is still missing; this suggestion was inferred from your provided details."
                    : "No value for this required field was found in the provided information.",
                prompt: buildFieldPrompt(field, suggestion?.value),
                suggested_value: suggestion?.value,
            };
        });

    const requiredCount = requiredFields.length;
    const requiredWithValues = requiredCount - missingRequiredFields.length;
    const completionPercent = requiredCount > 0
        ? Math.round((requiredWithValues / requiredCount) * 100)
        : schema.title?.trim()
            ? 100
            : 0;

    schema.intelligence = {
        completion: {
            required_total: requiredCount,
            required_filled: requiredWithValues,
            percent: completionPercent,
        },
        missing_required_fields: missingRequiredFields,
        suggestions,
        next_question: missingRequiredFields.length > 0
            ? missingRequiredFields[0].prompt
            : "All required fields are present. Confirm to proceed with publishing.",
    };

    const hasEssentialValues = !!schema.title?.trim() && (hints.recipient || requiredWithValues > 0);
    const hasAllRequired = missingRequiredFields.length === 0;
    const baseConfidence = Number.isFinite(schema.confidence) ? schema.confidence : 0;

    let nextPhase = phase;
    if (hints.latestUserText && messageHasConfirmation(hints.latestUserText) && hasEssentialValues && hasAllRequired) {
        nextPhase = "done";
        schema.confidence = Math.max(baseConfidence, 95);
    } else if (requiredCount > 0) {
        const completionRatio = requiredWithValues / requiredCount;
        const confidenceFloor = Math.round(30 + completionRatio * 65);
        schema.confidence = Math.max(baseConfidence, confidenceFloor);
        if (!hasAllRequired && nextPhase === "done") {
            nextPhase = "content";
        }
    } else {
        schema.confidence = Math.max(baseConfidence, hasEssentialValues ? 55 : 25);
    }

    if (!hasAllRequired) {
        schema.confidence = Math.min(schema.confidence, 92);
    }

    return { schema, phase: nextPhase };
}

export async function runCertificateChat(
    messages: ChatMessage[]
): Promise<CertificateChatResponse> {
    const groqMessages = messages.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
    }));

    const response = await groq.chat.completions.create({
        model: "llama-3.3-70b-versatile",
        temperature: 0.3,
        messages: [
            { role: "system", content: SYSTEM_PROMPT },
            ...groqMessages,
        ],
        max_tokens: 2048,
    });

    const rawText = response.choices[0]?.message?.content ?? "";
    const parsed = extractJSON(rawText);

    if (!parsed || typeof parsed.reply !== "string") {
        // Fallback: return raw text as discovery reply
        return {
            reply: rawText || "I could not process that. Could you rephrase?",
            phase: "discovery",
        };
    }

    const phase = (["discovery", "design", "content", "confirm", "done"].includes(parsed.phase))
        ? parsed.phase as CertificateChatResponse["phase"]
        : "discovery";

    let schema: DynamicCertificateSchema | undefined = parsed.schema ?? undefined;
    let resolvedPhase = phase;
    if (schema && typeof schema === "object" && Array.isArray(schema.fields)) {
        const enriched = enrichSchemaFromMessages(schema, messages, phase);
        schema = enriched.schema;
        resolvedPhase = enriched.phase;
    }

    return {
        reply: parsed.reply,
        phase: resolvedPhase,
        schema,
    };
}
