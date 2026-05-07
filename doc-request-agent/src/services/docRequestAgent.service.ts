import Groq from 'groq-sdk';
import fetch from 'node-fetch';
import { loadBackendEnv } from '../utils/loadBackendEnv';

loadBackendEnv();

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const BACKEND_API_URL = process.env.BACKEND_API_URL ?? 'http://localhost:4000';
const FRONTEND_URL = process.env.FRONTEND_URL ?? process.env.APP_URL ?? 'http://localhost:5173';

export interface ChatMessage {
    role: 'user' | 'assistant';
    content: string;
}

export interface AgentResponse {
    reply: string;
    phase: 'parse' | 'confirm' | 'dispatch' | 'done';
    parsed?: {
        template_name: string;
        job_requirement_text?: string;
        required_docs: string[];
        emails: string[];
    };
    suggestions?: string[];
    dispatch_result?: {
        invites_sent?: number;
        posting_url: string;
    };
}

const SYSTEM_PROMPT = `You are "Certisure Document Request Agent". Your job is to help an organization set up a document collection request.

You work in 3 phases:

**PHASE 1 – PARSE**
The organization will paste raw text (from a policy document, job description, PDF, etc.) describing:
- What documents are required from users (e.g. Government ID, Degree Certificate, Background Check)

If the text came from an uploaded file, it may contain OCR noise, table rows, or formatting artifacts. Still infer the underlying required documents and template purpose from the content.

Extract:
- template_name: A concise name for this request (e.g. "Software Engineer – Background Verification")
- job_requirement_text: The raw job requirement / policy text that should later be used to verify candidate claims
- required_docs: Array of document type strings
- emails: Array of valid email addresses ONLY if explicitly listed in the text — never ask for them

If the text is ambiguous about required documents, ask one clarifying question. Once confident about required_docs, move to CONFIRM phase.

**PHASE 2 – CONFIRM**
Present a clear summary of:
- The template name
- The required documents list
- Emails found (only show this section if emails were explicitly in the text)
- Practical suggestions to improve request quality (e.g. missing likely documents, ambiguous doc names)

Ask the user: "Does this look correct? Reply 'yes' to publish the request, or tell me what to change."
Do NOT ask for email addresses if none were provided — the posting link handles open submissions.

**PHASE 3 – DISPATCH**
When the user confirms with 'yes', set phase to "dispatch".
The system will:
1. Create the document template
2. Generate a public posting link anyone can use to self-submit
3. If emails were provided, also send individual email invitations

--- OUTPUT FORMAT ---
Always respond ONLY with this exact JSON (no markdown outside the JSON block):

{
  "reply": "Your message to the organization user",
  "phase": "parse|confirm|dispatch|done",
  "parsed": {
    "template_name": "...",
    "job_requirement_text": "...",
    "required_docs": ["...", "..."],
    "emails": ["...", "..."]
  },
  "suggestions": ["...", "..."]
}

Rules:
- parsed can be null during parse phase if still gathering info
- In confirm phase, always include parsed with the extracted data (emails may be an empty array if none were found)
- In confirm phase, include 2-5 concise suggestions in "suggestions" whenever parsed data is available
- In dispatch phase, include the final confirmed parsed data
- NEVER ask for or prompt for email addresses — emails are purely optional
- suggestions must be short, actionable, and focused on improving request quality
- Keep replies concise and professional
- Never expose raw JSON in the reply text field`;

interface ParsedPayload {
    template_name: string;
    job_requirement_text?: string;
    required_docs: string[];
    emails: string[];
}

class BackendRequestError extends Error {
    status: number;
    constructor(status: number, message: string) {
        super(message);
        this.status = status;
    }
}

function normalizeBackendApiUrl(rawUrl: string): string {
    const trimmed = rawUrl.replace(/\/+$/g, '');
    return /\/api(\/|$)/.test(trimmed) ? trimmed : `${trimmed}/api`;
}

function extractErrorMessage(payload: unknown): string {
    if (!payload || typeof payload !== 'object') return '';
    const record = payload as { message?: unknown; error?: unknown };

    if (typeof record.message === 'string' && record.message.trim()) {
        return record.message.trim();
    }

    if (Array.isArray(record.message) && record.message.length) {
        const first = record.message.find((entry) => typeof entry === 'string' && entry.trim());
        if (typeof first === 'string') return first.trim();
    }

    if (typeof record.error === 'string' && record.error.trim()) {
        return record.error.trim();
    }

    return '';
}

async function parseResponseOrThrow<T>(response: any, fallbackMessage: string): Promise<T> {
    const rawBody = await response.text().catch(() => '');
    const parsed = rawBody
        ? (() => {
            try {
                return JSON.parse(rawBody);
            } catch {
                return rawBody;
            }
        })()
        : null;

    if (!response.ok) {
        const parsedMessage =
            extractErrorMessage(parsed) ||
            (typeof parsed === 'string' ? parsed.trim() : '') ||
            response.statusText ||
            fallbackMessage;
        throw new BackendRequestError(response.status, parsedMessage || fallbackMessage);
    }

    if (parsed === null) return {} as T;
    if (typeof parsed === 'string') return {} as T;
    return parsed as T;
}

function cleanText(value: unknown): string {
    if (typeof value !== 'string') return '';
    return value.trim();
}

function normalizeDocType(value: unknown): string {
    return cleanText(value).replace(/\s+/g, ' ');
}

function normalizeEmail(value: unknown): string {
    return cleanText(value).toLowerCase();
}

function normalizeStringArray(
    value: unknown,
    cleaner: (entry: unknown) => string = cleanText,
): string[] {
    if (!Array.isArray(value)) return [];
    const out: string[] = [];
    const seen = new Set<string>();
    for (const entry of value) {
        const cleaned = cleaner(entry);
        if (!cleaned) continue;
        const key = cleaned.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(cleaned);
    }
    return out;
}

function normalizeParsedPayload(value: unknown): ParsedPayload | undefined {
    if (!value || typeof value !== 'object') return undefined;
    const parsed = value as {
        template_name?: unknown;
        job_requirement_text?: unknown;
        required_docs?: unknown;
        emails?: unknown;
    };
    const template_name = cleanText(parsed.template_name) || 'Document Request';
    const job_requirement_text = cleanText(parsed.job_requirement_text);
    const required_docs = normalizeStringArray(parsed.required_docs, normalizeDocType);
    const emails = normalizeStringArray(parsed.emails, normalizeEmail);
    if (!required_docs.length && !emails.length) return undefined;
    return {
        template_name,
        ...(job_requirement_text ? { job_requirement_text } : {}),
        required_docs,
        emails,
    };
}

function resolveFrontendBaseUrl(appUrl?: string): string {
    const configured = FRONTEND_URL.trim();
    const candidate = appUrl?.trim();
    return (candidate || configured || 'http://localhost:5173').replace(/\/+$/, '');
}

function normalizeSuggestions(value: unknown): string[] {
    return normalizeStringArray(value, (entry) => cleanText(entry).replace(/\s+/g, ' '))
        .slice(0, 6);
}

function fallbackSuggestions(parsed: ParsedPayload, sourceText: string): string[] {
    const suggestions: string[] = [];
    const templateNameLower = parsed.template_name.toLowerCase();
    const docsLower = parsed.required_docs.map((d) => d.toLowerCase());
    const emailDomains = parsed.emails
        .map((email) => email.split('@')[1] || '')
        .filter(Boolean);
    const uniqueDomains = [...new Set(emailDomains)];
    const context = sourceText.toLowerCase();

    if (!parsed.required_docs.length) {
        suggestions.push('Add at least one required document before sending invites.');
    } else if (parsed.required_docs.length === 1) {
        suggestions.push('Confirm whether a single document is enough, or add supporting documents.');
    }

    if (!parsed.emails.length) {
        suggestions.push('No recipient emails found; publish a public posting link for open applications.');
    }

    if (
        templateNameLower === 'document request' ||
        templateNameLower === 'request' ||
        templateNameLower.length < 8
    ) {
        suggestions.push('Use a more specific template name (team/process + month or cycle).');
    }

    if (uniqueDomains.length > 1) {
        suggestions.push('Emails contain multiple domains. Verify external recipients are intended.');
    }

    const hasGovId = docsLower.some((doc) => /passport|aadhaar|aadhar|government id|national id|id card|driver/i.test(doc));
    if (/kyc|background|identity|onboarding/.test(context) && !hasGovId) {
        suggestions.push('For identity-heavy workflows, consider adding one government ID document.');
    }

    const hasAddressProof = docsLower.some((doc) => /address|utility bill|bank statement|residence|rent/i.test(doc));
    if (/address|residence|proof of address/.test(context) && !hasAddressProof) {
        suggestions.push('The text mentions address verification; consider adding a proof-of-address document.');
    }

    const hasEducation = docsLower.some((doc) => /degree|marksheet|transcript|diploma|education/i.test(doc));
    if (/education|degree|academic|university|college/.test(context) && !hasEducation) {
        suggestions.push('Education context detected; confirm whether degree/transcript documents are required.');
    }

    return normalizeSuggestions(suggestions).slice(0, 5);
}

function buildSuggestions(
    parsed: ParsedPayload | undefined,
    messages: ChatMessage[],
    modelSuggestions: string[],
): string[] | undefined {
    if (!parsed) return modelSuggestions.length ? modelSuggestions : undefined;
    if (modelSuggestions.length) return modelSuggestions;
    const sourceText = messages
        .filter((m) => m.role === 'user')
        .map((m) => m.content)
        .join('\n');
    const generated = fallbackSuggestions(parsed, sourceText);
    return generated.length ? generated : undefined;
}

// Emails are optional — no longer prompt for them
function ensureEmailCollectionPrompt(
    baseReply: string,
    _phase: AgentResponse['phase'],
    _parsed: ParsedPayload | undefined,
): string {
    return baseReply;
}

function extractJSON(text: string): any {
    try { return JSON.parse(text); } catch {/* continue */ }
    const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (fenceMatch) {
        try { return JSON.parse(fenceMatch[1].trim()); } catch {/* continue */ }
    }
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start !== -1 && end !== -1 && end > start) {
        try { return JSON.parse(text.slice(start, end + 1)); } catch {/* continue */ }
    }
    return null;
}

export async function runDocRequestAgentChat(
    messages: ChatMessage[],
    orgToken: string,
    appUrl?: string,
): Promise<AgentResponse> {
    const groqMessages = messages.map((m) => ({
        role: m.role as 'user' | 'assistant',
        content: m.content,
    }));

    const response = await groq.chat.completions.create({
        model: 'llama-3.3-70b-versatile',
        temperature: 0.2,
        messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...groqMessages],
        max_tokens: 1024,
    });

    const rawText = response.choices[0]?.message?.content ?? '';
    const parsed = extractJSON(rawText);

    if (!parsed || typeof parsed.reply !== 'string') {
        return { reply: rawText || 'Could not process. Please rephrase.', phase: 'parse' };
    }

    const phase: AgentResponse['phase'] = ['parse', 'confirm', 'dispatch', 'done'].includes(parsed.phase)
        ? parsed.phase
        : 'parse';
    const normalizedParsed = normalizeParsedPayload(parsed.parsed);
    const suggestions = buildSuggestions(normalizedParsed, messages, normalizeSuggestions(parsed.suggestions));
    const replyWithEmailAsk = ensureEmailCollectionPrompt(parsed.reply, phase, normalizedParsed);

    // Auto-dispatch when agent reaches dispatch phase
    if (phase === 'dispatch' && normalizedParsed?.template_name && orgToken) {
        if (!normalizedParsed.required_docs.length) {
            return {
                reply: 'I need at least one required document before publishing. Please share or confirm the document list first.',
                phase: 'confirm',
                parsed: normalizedParsed,
                suggestions,
            };
        }

        try {
            const backendApiUrl = normalizeBackendApiUrl(BACKEND_API_URL);
            const headers = {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${orgToken}`,
            };

            // Step 1 — Create template
            const tplRes = await fetch(`${backendApiUrl}/doc-requests/templates`, {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    template_name: normalizedParsed.template_name,
                    job_requirement_text: normalizedParsed.job_requirement_text,
                }),
            });
            const tplData = await parseResponseOrThrow<{ template_id: string }>(
                tplRes,
                'Template creation failed',
            );

            const templateId = tplData.template_id;

            // Step 2 — Add required document items
            const itemsRes = await fetch(`${backendApiUrl}/doc-requests/templates/${templateId}/items`, {
                method: 'POST',
                headers,
                body: JSON.stringify({ required_docs: normalizedParsed.required_docs }),
            });
            await parseResponseOrThrow(itemsRes, 'Adding required document items failed');

            // Step 3 (optional) — Send email invites only if emails were explicitly provided
            let invitesSent: number | undefined;
            if (normalizedParsed.emails.length > 0) {
                const invRes = await fetch(`${backendApiUrl}/doc-requests/templates/${templateId}/invites`, {
                    method: 'POST',
                    headers,
                    body: JSON.stringify({ emails: normalizedParsed.emails }),
                });
                const invData = await parseResponseOrThrow<{ invites_sent: number }>(
                    invRes,
                    'Creating invites failed',
                );
                invitesSent = invData.invites_sent ?? normalizedParsed.emails.length;
            }

            // Always derive a public posting URL from the Certisure frontend base.
            const appBaseUrl = resolveFrontendBaseUrl(appUrl);
            const postingUrl = `${appBaseUrl}/posting/${templateId}`;

            return {
                reply: parsed.reply,
                phase: 'done',
                parsed: normalizedParsed,
                suggestions,
                dispatch_result: {
                    posting_url: postingUrl,
                    ...(invitesSent !== undefined ? { invites_sent: invitesSent } : {}),
                },
            };
        } catch (err: any) {
            console.error('[DocRequestAgent] dispatch error:', err);

            const statusCode = typeof err?.status === 'number' ? err.status : undefined;
            const message = typeof err?.message === 'string' ? err.message : 'Unknown backend error';

            if (statusCode === 401 || statusCode === 403) {
                return {
                    reply:
                        'I could not publish the request because your session is not authorized (401/403). Please sign in again, then reply "yes" to retry.',
                    phase: 'confirm',
                    parsed: normalizedParsed,
                    suggestions,
                };
            }

            return {
                reply: `I could not publish the request due to a backend error: ${message}. Please fix the issue and reply "yes" to retry.`,
                phase: 'confirm',
                parsed: normalizedParsed,
                suggestions,
            };
        }
    }

    return {
        reply: replyWithEmailAsk,
        phase,
        parsed: normalizedParsed,
        suggestions,
    };
}