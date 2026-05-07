// import { API_BASE_URL } from '@/lib/apiConfig';
// import { readSessionSnapshot } from '@/services/sessionStorage';
// import { requestForm } from '@/api/http';

// const DOC_AGENT_URL = import.meta.env.VITE_DOC_REQUEST_AGENT_URL ?? 'http://localhost:3004';

// // ─── Agent types ─────────────────────────────────────────────────────────────

// export interface DocAgentMessage {
//     role: 'user' | 'assistant';
//     content: string;
// }

// export interface DocAgentResponse {
//     reply: string;
//     phase: 'parse' | 'confirm' | 'dispatch' | 'done';
//     parsed?: {
//         template_name: string;
//         required_docs: string[];
//         emails: string[];
//     };
//     suggestions?: string[];
//     dispatch_result?: {
//         posting_url: string;
//         invites_sent?: number;
//     };
// }

// // ─── Backend types ────────────────────────────────────────────────────────────

// export interface TemplatePosting {
//     template_id: string;
//     template_name: string;
//     organization_name?: string;
//     created_at: string;
//     required_docs: { item_id: string; doc_type: string }[];
// }

// export interface SelfApplyResult {
//     invite_id: string;
//     invite_token: string;
//     already_applied: boolean;
// }

// export interface JdClaim {
//     claim_type: string;
//     value: string;
//     verified: boolean;
//     status: string;
//     source: string;
//     matched_by?: string;
// }
 
// export interface JdVerification {
//     total_claims: number;
//     verified: number;
//     unverified: number;
//     trust_score: number | null;
//     verdict: string;
//     claims: JdClaim[];
// }
 
// export interface OsintVerificationResult {
//     resume_claims: { employers: string[]; skills: string[]; education: string[] };
//     requirements: string[];
//     verification: JdVerification;
// }
 
// export interface SelfApplyWithResumeResult {
//     invite_id: string;
//     invite_token: string;
//     already_applied: boolean;
//     verification?: OsintVerificationResult;  // present when OSINT ran synchronously
// }

// export interface DocRequestTemplate {
//     template_id: string;
//     template_name: string;
//     created_at: string;
//     required_docs: string[];
//     invites_total: number;
//     invites_pending: number;
//     invites_partial: number;
//     invites_fulfilled: number;
// }

// export interface TemplateDetailItem {
//     item_id: string;
//     doc_type: string;
//     submitted: boolean;
//     asset_id: string | null;
//     upload_note: string | null;
// }

// export interface TemplateDetailInvite {
//     invite_id: string;
//     email: string;
//     status: 'PENDING' | 'PARTIALLY_FULFILLED' | 'FULFILLED';
//     created_at: string;
//     fulfilled_at: string | null;
//     intelligence_status: 'NOT_STARTED' | 'RUNNING' | 'READY' | 'FAILED';
//     intelligence_generated_at: string | null;
//     intelligence_error: string | null;
//     intelligence_report: ListingCandidateIntelligence | null;
//     items: TemplateDetailItem[];
// }

// export interface RequirementResult {
//     requirement: string;
//     status: 'FULFILLED' | 'NEEDS_REVIEW' | 'NO_PROOF';
//     confidence: number;
//     reasoning: string;
//     evidence?: string;
// }

// export interface VerificationAgentReport {
//     candidate_email: string;
//     documents_analyzed: number;
//     overall_status: 'FULFILLED' | 'PARTIALLY_FULFILLED' | 'NEEDS_REVIEW' | 'INSUFFICIENT';
//     overall_confidence: number;
//     requirements: RequirementResult[];
//     summary: string;
//     escalate_to_human: boolean;
//     escalation_reason?: string;
//     analyzed_at: string;
// }

// export interface OsintIntakeResult {
//     status: 'SKIPPED' | 'SUBMITTED' | 'UNAVAILABLE' | 'FAILED';
//     reason?: string;
//     endpoint?: string;
//     mode?: 'resume' | 'name_email' | 'name_only' | 'email_only';
//     result?: unknown;
// }

// export interface ListingCandidateIntelligence {
//     template_id: string;
//     invite_id: string;
//     candidate_email: string;
//     invite_status: TemplateDetailInvite['status'];
//     verification_report: VerificationAgentReport;
//     osint: OsintIntakeResult;
// }

// export interface TemplateDetail {
//     template_id: string;
//     template_name: string;
//     created_at: string;
//     required_docs: { item_id: string; doc_type: string }[];
//     invites: TemplateDetailInvite[];
// }

// export interface DocRequestItemStatus {
//     item_id: string;
//     doc_type: string;
//     submitted: boolean;
//     submission_id: string | null;
//     asset_id: string | null;
//     upload_note: string | null;
// }

// export interface DocRequestInvite {
//     invite_id: string;
//     invite_token: string;
//     template_id: string;
//     template_name: string;
//     status: 'PENDING' | 'PARTIALLY_FULFILLED' | 'FULFILLED';
//     created_at: string;
//     fulfilled_at: string | null;
//     items: DocRequestItemStatus[];
// }

// export interface VerifiedInviteAsset {
//     asset_id: string;
//     title: string;
//     type: string | null;
//     content_hash: string | null;
//     created_at: string;
//     share_token: string | null;
//     suggested: boolean;
// }

// export interface DirectShareAsset {
//     asset_id: string;
//     title: string;
//     type: string | null;
//     content_hash: string | null;
//     created_at: string;
//     share_token: string | null;
// }

// export interface ShareSessionSelection {
//     item_id: string;
//     asset_id: string;
// }

// export interface CreatedShareSession {
//     session_id: string;
//     invite_id: string;
//     status: 'ACTIVE' | 'EXPIRED' | 'COMPLETED' | 'REVOKED';
//     created_at: string;
//     expires_at: string;
//     access_link: string;
//     access_key: string;
//     proof_commitment_hash: string;
//     proof_recorded: boolean;
//     invite_progress: {
//         status: 'PENDING' | 'PARTIALLY_FULFILLED' | 'FULFILLED';
//         submitted_count: number;
//         total_items: number;
//     };
//     shared_documents: Array<{
//         item_id: string;
//         doc_type: string;
//         asset_id: string;
//         title: string;
//         share_token: string;
//         share_link: string;
//     }>;
// }

// export interface ShareSessionProofRecord {
//     session_id: string;
//     proof_commitment_hash: string;
//     proof_tx_hash: string;
//     proof_certificate_id: string | null;
//     proof_chain_id: number | null;
//     proof_recorded_at: string;
//     status: 'ACTIVE' | 'EXPIRED' | 'COMPLETED' | 'REVOKED';
// }

// export interface PublicShareSessionAccess {
//     session_id: string;
//     invite_id: string;
//     template_name: string;
//     shared_by_email: string;
//     created_at: string;
//     expires_at: string;
//     proof: {
//         commitment_hash: string;
//         tx_hash: string | null;
//         certificate_id: string | null;
//         chain_id: number | null;
//         recorded_at: string | null;
//     };
//     documents: Array<{
//         item_id: string;
//         doc_type: string;
//         asset_id: string;
//         share_token: string;
//         share_link: string;
//     }>;
// }

// export interface CreatedDirectShareSession {
//     session_type: 'USER_DIRECT';
//     session_id: string;
//     status: 'ACTIVE' | 'EXPIRED' | 'COMPLETED' | 'REVOKED';
//     created_at: string;
//     expires_at: string;
//     access_link: string;
//     access_key: string;
//     recipients_total: number;
//     emails_sent: number;
//     shared_documents: Array<{
//         asset_id: string;
//         title: string;
//         type: string | null;
//         share_token: string;
//         share_link: string;
//     }>;
// }

// // ─── Helpers ──────────────────────────────────────────────────────────────────

// function buildApiUrl(path: string): string {
//     return `${API_BASE_URL}${path}`;
// }

// function getAuthHeaders(): HeadersInit {
//     const token = readSessionSnapshot().token;
//     return {
//         'Content-Type': 'application/json',
//         ...(token ? { Authorization: `Bearer ${token}` } : {}),
//     };
// }

// function getToken(): string {
//     return readSessionSnapshot().token ?? '';
// }

// function getAppOrigin(): string | undefined {
//     return typeof window === 'undefined' ? undefined : window.location.origin;
// }

// function normalizePostingUrl<T extends DocAgentResponse>(payload: T): T {
//     const postingUrl = payload.dispatch_result?.posting_url;
//     if (!postingUrl || typeof window === 'undefined') return payload;

//     try {
//         const url = new URL(postingUrl);
//         const apiUrl = new URL(API_BASE_URL);
//         if (url.pathname.startsWith('/posting/') && url.origin === apiUrl.origin) {
//             payload.dispatch_result.posting_url = `${window.location.origin}${url.pathname}`;
//         }
//     } catch {
//         // Keep the original URL if it is not parseable.
//     }

//     return payload;
// }

// function extractMessage(payload: unknown): string | null {
//     if (!payload || typeof payload !== 'object') {
//         return null;
//     }

//     const maybeMessage = (payload as { message?: unknown }).message;
//     if (typeof maybeMessage === 'string' && maybeMessage.trim()) {
//         return maybeMessage;
//     }

//     const maybeError = (payload as { error?: unknown }).error;
//     if (typeof maybeError === 'string' && maybeError.trim()) {
//         return maybeError;
//     }

//     return null;
// }

// async function handleResponse<T>(res: Response): Promise<T> {
//     const rawBody = await res.text().catch(() => '');
//     const parsedBody = rawBody
//         ? (() => {
//             try {
//                 return JSON.parse(rawBody) as unknown;
//             } catch {
//                 return rawBody;
//             }
//         })()
//         : null;

//     if (!res.ok) {
//         const message =
//             extractMessage(parsedBody) ||
//             (typeof parsedBody === 'string' && parsedBody.trim()) ||
//             res.statusText ||
//             `HTTP ${res.status}`;
//         throw new Error(message);
//     }

//     if (parsedBody === null) {
//         return null as T;
//     }

//     if (typeof parsedBody === 'string') {
//         throw new Error('Server returned a non-JSON response.');
//     }

//     return parsedBody as T;
// }

// // ─── API ──────────────────────────────────────────────────────────────────────

// export const docRequestApi = {
//     // ─── AI Agent ──────────────────────────────────────────────────────────
//     async chat(messages: DocAgentMessage[]): Promise<DocAgentResponse> {
//         const res = await fetch(`${DOC_AGENT_URL}/chat`, {
//             method: 'POST',
//             headers: { 'Content-Type': 'application/json' },
//             body: JSON.stringify({ messages, orgToken: getToken(), appUrl: getAppOrigin() }),
//         });
//         const payload = await handleResponse<DocAgentResponse>(res);
//         return normalizePostingUrl(payload);
//     },

//     async uploadFile(file: File): Promise<{ text: string }> {
//         const form = new FormData();
//         form.append('file', file);
//         const res = await fetch(`${DOC_AGENT_URL}/chat/upload-file`, { method: 'POST', body: form });
//         return handleResponse<{ text: string }>(res);
//     },

//     /** @deprecated Use uploadFile instead */
//     async uploadPdf(file: File): Promise<{ text: string }> {
//         return this.uploadFile(file);
//     },

//     // ─── Org ───────────────────────────────────────────────────────────────
//     async listTemplates(): Promise<DocRequestTemplate[]> {
//         const res = await fetch(buildApiUrl('/doc-requests/templates'), { headers: getAuthHeaders() });
//         return handleResponse<DocRequestTemplate[]>(res);
//     },

//     async getTemplateDetail(templateId: string): Promise<TemplateDetail> {
//         const res = await fetch(buildApiUrl(`/doc-requests/templates/${templateId}`), { headers: getAuthHeaders() });
//         return handleResponse<TemplateDetail>(res);
//     },

//     async analyzeInviteIntelligence(templateId: string, inviteId: string): Promise<ListingCandidateIntelligence> {
//         const res = await fetch(buildApiUrl(`/doc-requests/templates/${templateId}/invites/${inviteId}/intelligence`), {
//             method: 'POST',
//             headers: getAuthHeaders(),
//         });
//         return handleResponse<ListingCandidateIntelligence>(res);
//     },

//     // ─── User ──────────────────────────────────────────────────────────────
//     async listMyInvites(): Promise<DocRequestInvite[]> {
//         const res = await fetch(buildApiUrl('/doc-requests/invites/me'), { headers: getAuthHeaders() });
//         return handleResponse<DocRequestInvite[]>(res);
//     },

//     async submitDocument(
//         inviteId: string,
//         payload: { item_id: string; asset_id?: string; upload_note?: string },
//     ): Promise<{
//         invite_id: string;
//         status: string;
//         submitted_count: number;
//         total_items: number;
//         intelligence_status?: TemplateDetailInvite['intelligence_status'];
//     }> {
//         const res = await fetch(buildApiUrl(`/doc-requests/invites/${inviteId}/submit`), {
//             method: 'POST',
//             headers: getAuthHeaders(),
//             body: JSON.stringify(payload),
//         });
//         return handleResponse<{
//             invite_id: string;
//             status: string;
//             submitted_count: number;
//             total_items: number;
//             intelligence_status?: TemplateDetailInvite['intelligence_status'];
//         }>(res);
//     },

//     async listVerifiedAssetsForInvite(inviteId: string): Promise<VerifiedInviteAsset[]> {
//         const res = await fetch(buildApiUrl(`/doc-requests/invites/${inviteId}/verified-assets`), {
//             headers: getAuthHeaders(),
//         });
//         return handleResponse<VerifiedInviteAsset[]>(res);
//     },

//     async listVerifiedAssetsForUserShare(): Promise<DirectShareAsset[]> {
//         const res = await fetch(buildApiUrl('/doc-requests/user-share/assets'), {
//             headers: getAuthHeaders(),
//         });
//         return handleResponse<DirectShareAsset[]>(res);
//     },

//     async createShareSession(
//         inviteId: string,
//         payload: { selections: ShareSessionSelection[]; expires_in_minutes?: number },
//     ): Promise<CreatedShareSession> {
//         const res = await fetch(buildApiUrl(`/doc-requests/invites/${inviteId}/share-session`), {
//             method: 'POST',
//             headers: getAuthHeaders(),
//             body: JSON.stringify(payload),
//         });
//         return handleResponse<CreatedShareSession>(res);
//     },

//     async createDirectShareSession(payload: {
//         asset_ids: string[];
//         expires_in_minutes?: number;
//         recipient_emails?: string[];
//     }): Promise<CreatedDirectShareSession> {
//         const res = await fetch(buildApiUrl('/doc-requests/user-share/sessions'), {
//             method: 'POST',
//             headers: getAuthHeaders(),
//             body: JSON.stringify(payload),
//         });
//         return handleResponse<CreatedDirectShareSession>(res);
//     },

//     async recordShareSessionProof(
//         sessionId: string,
//         payload: {
//             proof_commitment_hash: string;
//             proof_tx_hash: string;
//             proof_certificate_id?: string;
//             proof_chain_id?: number;
//         },
//     ): Promise<ShareSessionProofRecord> {
//         const res = await fetch(buildApiUrl(`/doc-requests/share-sessions/${sessionId}/proof`), {
//             method: 'POST',
//             headers: getAuthHeaders(),
//             body: JSON.stringify(payload),
//         });
//         return handleResponse<ShareSessionProofRecord>(res);
//     },

//     async accessShareSession(accessToken: string, accessKey: string): Promise<PublicShareSessionAccess> {
//         const res = await fetch(buildApiUrl(`/doc-requests/public/share-session/${accessToken}/access`), {
//             method: 'POST',
//             headers: { 'Content-Type': 'application/json' },
//             body: JSON.stringify({ access_key: accessKey }),
//         });
//         return handleResponse<PublicShareSessionAccess>(res);
//     },

//     // ─── Public Posting ────────────────────────────────────────────────────
//     async listPublicPostings(): Promise<TemplatePosting[]> {
//         const res = await fetch(buildApiUrl('/doc-requests/public/postings'));
//         return handleResponse<TemplatePosting[]>(res);
//     },

//     async getPosting(templateId: string): Promise<TemplatePosting> {
//         const res = await fetch(buildApiUrl(`/doc-requests/public/posting/${templateId}`));
//         return handleResponse<TemplatePosting>(res);
//     },

//     async selfApply(templateId: string): Promise<SelfApplyResult> {
//         const res = await fetch(buildApiUrl(`/doc-requests/templates/${templateId}/self-apply`), {
//             method: 'POST',
//             headers: getAuthHeaders(),
//         });
//         return handleResponse<SelfApplyResult>(res);
//     },
//     async selfApplyWithResume(
//     templateId: string,
//     resume: File,
// ): Promise<SelfApplyWithResumeResult> {
//     const form = new FormData();
//     form.append('resume', resume);
//     return requestForm<SelfApplyWithResumeResult>(
//         `/doc-requests/templates/${templateId}/self-apply`,
//         form,
//     );
// },
// };

import { API_BASE_URL } from '@/lib/apiConfig';
import { readSessionSnapshot } from '@/services/sessionStorage';
import { requestForm } from '@/api/http';

const DOC_AGENT_URL = import.meta.env.VITE_DOC_REQUEST_AGENT_URL ?? 'http://localhost:3004';

// ─── Agent types ─────────────────────────────────────────────────────────────

export interface DocAgentMessage {
    role: 'user' | 'assistant';
    content: string;
}

export interface DocAgentResponse {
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
        posting_url: string;
        invites_sent?: number;
    };
}

// ─── Backend types ────────────────────────────────────────────────────────────

export interface TemplatePosting {
    template_id: string;
    template_name: string;
    organization_name?: string;
    created_at: string;
    required_docs: { item_id: string; doc_type: string }[];
}

export interface SelfApplyResult {
    invite_id: string;
    invite_token: string;
    already_applied: boolean;
}

export interface JdClaim {
    claim_type: string;
    value: string;
    verified: boolean;
    status: string;
    source: string;
    matched_by?: string;
}

export interface JdVerification {
    total_claims: number;
    verified: number;
    unverified: number;
    trust_score: number | null;
    verdict: string;
    claims: JdClaim[];
}

export interface OsintVerificationResult {
    resume_claims: { employers: string[]; skills: string[]; education: string[] };
    requirements: string[];
    verification: JdVerification;
}

export interface SelfApplyWithResumeResult {
    invite_id: string;
    invite_token: string;
    already_applied: boolean;
    verification?: OsintVerificationResult; // present when OSINT ran synchronously
}

export interface DocRequestTemplate {
    template_id: string;
    template_name: string;
    job_requirement_text?: string | null;
    created_at: string;
    required_docs: string[];
    invites_total: number;
    invites_pending: number;
    invites_partial: number;
    invites_fulfilled: number;
}

export interface TemplateDetailItem {
    item_id: string;
    doc_type: string;
    source?: 'TEMPLATE' | 'AI_FOLLOW_UP';
    requested_requirement?: string | null;
    submitted: boolean;
    asset_id: string | null;
    upload_note: string | null;
}

export interface TemplateDetailInvite {
    invite_id: string;
    email: string;
    status: 'PENDING' | 'PARTIALLY_FULFILLED' | 'FULFILLED';
    created_at: string;
    fulfilled_at: string | null;
    intelligence_status: 'NOT_STARTED' | 'RUNNING' | 'READY' | 'FAILED';
    intelligence_generated_at: string | null;
    intelligence_error: string | null;
    intelligence_report: ListingCandidateIntelligence | null;
    items: TemplateDetailItem[];
}

export interface RequirementResult {
    requirement: string;
    status: 'FULFILLED' | 'NEEDS_REVIEW' | 'NO_PROOF';
    confidence: number;
    reasoning: string;
    evidence?: string;
}

export interface VerificationAgentReport {
    candidate_email: string;
    documents_analyzed: number;
    overall_status: 'FULFILLED' | 'PARTIALLY_FULFILLED' | 'NEEDS_REVIEW' | 'INSUFFICIENT';
    overall_confidence: number;
    requirements: RequirementResult[];
    summary: string;
    escalate_to_human: boolean;
    escalation_reason?: string;
    analyzed_at: string;
}

export interface OsintIntakeResult {
    status: 'SKIPPED' | 'SUBMITTED' | 'UNAVAILABLE' | 'FAILED';
    reason?: string;
    endpoint?: string;
    mode?: 'resume' | 'name_email' | 'name_only' | 'email_only';
    result?: unknown;
}

export interface AiDocumentRequestResult {
    status: 'NONE' | 'REQUESTED' | 'ALREADY_REQUESTED' | 'EMAIL_FAILED';
    requested_docs: Array<{
        item_id: string;
        doc_type: string;
        requirement: string;
    }>;
    emails_sent: number;
    reason?: string;
}

export interface ListingCandidateIntelligence {
    template_id: string;
    invite_id: string;
    candidate_email: string;
    invite_status: TemplateDetailInvite['status'];
    verification_report: VerificationAgentReport;
    osint: OsintIntakeResult;
    ai_document_request?: AiDocumentRequestResult;
}

export interface TemplateDetail {
    template_id: string;
    template_name: string;
    job_requirement_text?: string | null;
    created_at: string;
    required_docs: { item_id: string; doc_type: string }[];
    invites: TemplateDetailInvite[];
}

export interface DocRequestItemStatus {
    item_id: string;
    doc_type: string;
    source?: 'TEMPLATE' | 'AI_FOLLOW_UP';
    requested_requirement?: string | null;
    submitted: boolean;
    submission_id: string | null;
    asset_id: string | null;
    upload_note: string | null;
}

export interface DocRequestInvite {
    invite_id: string;
    invite_token: string;
    template_id: string;
    template_name: string;
    status: 'PENDING' | 'PARTIALLY_FULFILLED' | 'FULFILLED';
    created_at: string;
    fulfilled_at: string | null;
    items: DocRequestItemStatus[];
}

export interface VerifiedInviteAsset {
    asset_id: string;
    title: string;
    type: string | null;
    content_hash: string | null;
    created_at: string;
    share_token: string | null;
    suggested: boolean;
}

export interface DirectShareAsset {
    asset_id: string;
    title: string;
    type: string | null;
    content_hash: string | null;
    created_at: string;
    share_token: string | null;
}

export interface ShareSessionSelection {
    item_id: string;
    asset_id: string;
}

export interface CreatedShareSession {
    session_id: string;
    invite_id: string;
    status: 'ACTIVE' | 'EXPIRED' | 'COMPLETED' | 'REVOKED';
    created_at: string;
    expires_at: string;
    access_link: string;
    access_key: string;
    proof_commitment_hash: string;
    proof_recorded: boolean;
    invite_progress: {
        status: 'PENDING' | 'PARTIALLY_FULFILLED' | 'FULFILLED';
        submitted_count: number;
        total_items: number;
    };
    shared_documents: Array<{
        item_id: string;
        doc_type: string;
        asset_id: string;
        title: string;
        share_token: string;
        share_link: string;
    }>;
}

export interface ShareSessionProofRecord {
    session_id: string;
    proof_commitment_hash: string;
    proof_tx_hash: string;
    proof_certificate_id: string | null;
    proof_chain_id: number | null;
    proof_recorded_at: string;
    status: 'ACTIVE' | 'EXPIRED' | 'COMPLETED' | 'REVOKED';
}

export interface PublicShareSessionAccess {
    session_id: string;
    invite_id: string;
    template_name: string;
    shared_by_email: string;
    created_at: string;
    expires_at: string;
    proof: {
        commitment_hash: string;
        tx_hash: string | null;
        certificate_id: string | null;
        chain_id: number | null;
        recorded_at: string | null;
    };
    documents: Array<{
        item_id: string;
        doc_type: string;
        asset_id: string;
        share_token: string;
        share_link: string;
    }>;
}

export interface CreatedDirectShareSession {
    session_type: 'USER_DIRECT';
    session_id: string;
    status: 'ACTIVE' | 'EXPIRED' | 'COMPLETED' | 'REVOKED';
    created_at: string;
    expires_at: string;
    access_link: string;
    access_key: string;
    recipients_total: number;
    emails_sent: number;
    shared_documents: Array<{
        asset_id: string;
        title: string;
        type: string | null;
        share_token: string;
        share_link: string;
    }>;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function buildApiUrl(path: string): string {
    return `${API_BASE_URL}${path}`;
}

function getAuthHeaders(): HeadersInit {
    const token = readSessionSnapshot().token;
    return {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
}

function getToken(): string {
    return readSessionSnapshot().token ?? '';
}

function getAppOrigin(): string | undefined {
    return typeof window === 'undefined' ? undefined : window.location.origin;
}

function normalizePostingUrl<T extends DocAgentResponse>(payload: T): T {
    const postingUrl = payload.dispatch_result?.posting_url;
    if (!postingUrl || typeof window === 'undefined') return payload;

    try {
        const url = new URL(postingUrl);
        const apiUrl = new URL(API_BASE_URL);
        if (url.pathname.startsWith('/posting/') && url.origin === apiUrl.origin) {
            payload.dispatch_result.posting_url = `${window.location.origin}${url.pathname}`;
        }
    } catch {
        // Keep the original URL if it is not parseable.
    }

    return payload;
}

function extractMessage(payload: unknown): string | null {
    if (!payload || typeof payload !== 'object') {
        return null;
    }

    const maybeMessage = (payload as { message?: unknown }).message;
    if (typeof maybeMessage === 'string' && maybeMessage.trim()) {
        return maybeMessage;
    }

    const maybeError = (payload as { error?: unknown }).error;
    if (typeof maybeError === 'string' && maybeError.trim()) {
        return maybeError;
    }

    return null;
}

async function handleResponse<T>(res: Response): Promise<T> {
    const rawBody = await res.text().catch(() => '');
    const parsedBody = rawBody
        ? (() => {
            try {
                return JSON.parse(rawBody) as unknown;
            } catch {
                return rawBody;
            }
        })()
        : null;

    if (!res.ok) {
        const message =
            extractMessage(parsedBody) ||
            (typeof parsedBody === 'string' && parsedBody.trim()) ||
            res.statusText ||
            `HTTP ${res.status}`;
        throw new Error(message);
    }

    if (parsedBody === null) {
        return null as T;
    }

    if (typeof parsedBody === 'string') {
        throw new Error('Server returned a non-JSON response.');
    }

    return parsedBody as T;
}

// ─── API ──────────────────────────────────────────────────────────────────────

export const docRequestApi = {
    // ─── AI Agent ──────────────────────────────────────────────────────────
    async chat(messages: DocAgentMessage[]): Promise<DocAgentResponse> {
        const res = await fetch(`${DOC_AGENT_URL}/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ messages, orgToken: getToken(), appUrl: getAppOrigin() }),
        });
        const payload = await handleResponse<DocAgentResponse>(res);
        return normalizePostingUrl(payload);
    },

    async uploadFile(file: File): Promise<{ text: string }> {
        const form = new FormData();
        form.append('file', file);
        const res = await fetch(`${DOC_AGENT_URL}/chat/upload-file`, { method: 'POST', body: form });
        return handleResponse<{ text: string }>(res);
    },

    /** @deprecated Use uploadFile instead */
    async uploadPdf(file: File): Promise<{ text: string }> {
        return this.uploadFile(file);
    },

    // ─── Org ───────────────────────────────────────────────────────────────
    async listTemplates(): Promise<DocRequestTemplate[]> {
        const res = await fetch(buildApiUrl('/doc-requests/templates'), { headers: getAuthHeaders() });
        return handleResponse<DocRequestTemplate[]>(res);
    },

    async getTemplateDetail(templateId: string): Promise<TemplateDetail> {
        const res = await fetch(buildApiUrl(`/doc-requests/templates/${templateId}`), { headers: getAuthHeaders() });
        return handleResponse<TemplateDetail>(res);
    },

    async analyzeInviteIntelligence(templateId: string, inviteId: string): Promise<ListingCandidateIntelligence> {
        const res = await fetch(buildApiUrl(`/doc-requests/templates/${templateId}/invites/${inviteId}/intelligence`), {
            method: 'POST',
            headers: getAuthHeaders(),
        });
        return handleResponse<ListingCandidateIntelligence>(res);
    },

    // ─── User ──────────────────────────────────────────────────────────────
    async listMyInvites(): Promise<DocRequestInvite[]> {
        const res = await fetch(buildApiUrl('/doc-requests/invites/me'), { headers: getAuthHeaders() });
        return handleResponse<DocRequestInvite[]>(res);
    },

    async submitDocument(
        inviteId: string,
        payload: { item_id: string; asset_id?: string; upload_note?: string },
    ): Promise<{
        invite_id: string;
        status: string;
        submitted_count: number;
        total_items: number;
        intelligence_status?: TemplateDetailInvite['intelligence_status'];
    }> {
        const res = await fetch(buildApiUrl(`/doc-requests/invites/${inviteId}/submit`), {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify(payload),
        });
        return handleResponse<{
            invite_id: string;
            status: string;
            submitted_count: number;
            total_items: number;
            intelligence_status?: TemplateDetailInvite['intelligence_status'];
        }>(res);
    },

    async listVerifiedAssetsForInvite(inviteId: string): Promise<VerifiedInviteAsset[]> {
        const res = await fetch(buildApiUrl(`/doc-requests/invites/${inviteId}/verified-assets`), {
            headers: getAuthHeaders(),
        });
        return handleResponse<VerifiedInviteAsset[]>(res);
    },

    async listVerifiedAssetsForUserShare(): Promise<DirectShareAsset[]> {
        const res = await fetch(buildApiUrl('/doc-requests/user-share/assets'), {
            headers: getAuthHeaders(),
        });
        return handleResponse<DirectShareAsset[]>(res);
    },

    async createShareSession(
        inviteId: string,
        payload: { selections: ShareSessionSelection[]; expires_in_minutes?: number },
    ): Promise<CreatedShareSession> {
        const res = await fetch(buildApiUrl(`/doc-requests/invites/${inviteId}/share-session`), {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify(payload),
        });
        return handleResponse<CreatedShareSession>(res);
    },

    async createDirectShareSession(payload: {
        asset_ids: string[];
        expires_in_minutes?: number;
        recipient_emails?: string[];
    }): Promise<CreatedDirectShareSession> {
        const res = await fetch(buildApiUrl('/doc-requests/user-share/sessions'), {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify(payload),
        });
        return handleResponse<CreatedDirectShareSession>(res);
    },

    async recordShareSessionProof(
        sessionId: string,
        payload: {
            proof_commitment_hash: string;
            proof_tx_hash: string;
            proof_certificate_id?: string;
            proof_chain_id?: number;
        },
    ): Promise<ShareSessionProofRecord> {
        const res = await fetch(buildApiUrl(`/doc-requests/share-sessions/${sessionId}/proof`), {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify(payload),
        });
        return handleResponse<ShareSessionProofRecord>(res);
    },

    async accessShareSession(accessToken: string, accessKey: string): Promise<PublicShareSessionAccess> {
        const res = await fetch(buildApiUrl(`/doc-requests/public/share-session/${accessToken}/access`), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ access_key: accessKey }),
        });
        return handleResponse<PublicShareSessionAccess>(res);
    },

    // ─── Public Posting ────────────────────────────────────────────────────
    async listPublicPostings(): Promise<TemplatePosting[]> {
        const res = await fetch(buildApiUrl('/doc-requests/public/postings'));
        return handleResponse<TemplatePosting[]>(res);
    },

    async getPosting(templateId: string): Promise<TemplatePosting> {
        const res = await fetch(buildApiUrl(`/doc-requests/public/posting/${templateId}`));
        return handleResponse<TemplatePosting>(res);
    },

    async selfApply(templateId: string): Promise<SelfApplyResult> {
        const res = await fetch(buildApiUrl(`/doc-requests/templates/${templateId}/self-apply`), {
            method: 'POST',
            headers: getAuthHeaders(),
        });
        return handleResponse<SelfApplyResult>(res);
    },

    async selfApplyWithResume(
        templateId: string,
        resume: File,
    ): Promise<SelfApplyWithResumeResult> {
        const form = new FormData();
        form.append('resume', resume);
        return requestForm<SelfApplyWithResumeResult>(
            `/doc-requests/templates/${templateId}/self-apply`,
            form,
        );
    },
};