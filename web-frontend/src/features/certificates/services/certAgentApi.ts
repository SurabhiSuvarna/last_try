// Types for the dynamic certificate schema returned by the Certisure Agent
export interface DynamicFieldDefinition {
    key: string;
    label: string;
    type: "string" | "number" | "date" | "boolean" | "enum";
    required: boolean;
    value?: string | number | boolean | null;
    options?: string[];
    description?: string;
    warning?: string;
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
    confidence: number;
    intelligence?: SchemaIntelligence;
}

export interface ChatMessage {
    role: "user" | "assistant";
    content: string;
}

export interface AgentChatResponse {
    reply: string;
    phase: "discovery" | "design" | "content" | "confirm" | "done";
    schema?: DynamicCertificateSchema;
}

// Points to the agents service
const AGENT_BASE_URL = import.meta.env.VITE_AGENT_API_URL ?? "http://localhost:3000";

export async function sendCertificateChatMessage(
    messages: ChatMessage[]
): Promise<AgentChatResponse> {
    const response = await fetch(`${AGENT_BASE_URL}/certificate-chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages }),
    });

    if (!response.ok) {
        const err = await response.json().catch(() => ({ message: response.statusText }));
        throw new Error(err.message || `Agent error: ${response.status}`);
    }

    return response.json() as Promise<AgentChatResponse>;
}
