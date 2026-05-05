export interface Strength {
  intent: number;
  structure: number;
  data: number;
  integrity: number;
  overall: number;
}

export interface OrchestrationResult {
  stage: string;
  message: string;
  strength?: Strength;
  detected_columns?: string[];
  proposed_mapping?: Record<string, string>;
  mapping_confidence?: Record<string, number>;
  missing_required_fields?: string[];
  category?: string;
  class_name?: string;
  classification_confidence?: number;
  required_fields?: string[];
  optional_fields?: string[];
  layout_recommendation?: {
    style: string;
    orientation: "portrait" | "landscape";
    section_order: string[];
    visual_emphasis: string[];
  };
  metadata_structure?: {
    version: string;
    fields: Array<{
      key: string;
      type: "string" | "number" | "boolean" | "date" | "array" | "object";
      required: boolean;
      source: "system" | "computed" | "certificate_data";
      description: string;
    }>;
  };
  content_intelligence?: {
    suggested_title: string;
    suggested_description: string;
    suggested_issuer_claim: string;
    validity: {
      mode: "no_expiry" | "fixed_window" | "relative_duration";
      valid_from?: string;
      valid_until?: string;
      duration_days?: number;
      rationale: string;
    };
    ambiguity_flags: string[];
    weak_claim_flags: string[];
  };
  required_action: {
    type: string;
  };
}

export interface FormAssistResult {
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

export interface GeneratedCertificate {
  metadata: Record<string, unknown> & {
    on_chain?: {
      certificateId?: string;
      txHash?: string;
      commitmentHash?: string;
    };
  };
  data: Record<string, unknown>;
}

export interface CreationSession {
  stage?: string;
  generatedCertificates?: {
    totalRows: number;
    validCount: number;
    invalidCount: number;
    issuedCount?: number;
    failedIssueCount?: number;
    validCertificates?: GeneratedCertificate[];
    invalidRows?: unknown[];
    issuanceFailures?: unknown[];
  };
}

const AGENT_API_URL = import.meta.env.VITE_AGENT_API_URL ?? "http://localhost:3000";

async function parseResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let errorMessage = `Request failed with status ${response.status}`;
    try {
      const body = await response.json();
      if (typeof body?.message === "string") {
        errorMessage = body.message;
      }
    } catch {
      // no-op: fallback to default error message
    }
    throw new Error(errorMessage);
  }
  return response.json() as Promise<T>;
}

export async function orchestrate(input: {
  message?: string;
  file?: File | null;
  walletAddress?: string;
  autoCreate?: boolean;
}): Promise<OrchestrationResult> {
  const formData = new FormData();
  if (input.message && input.message.trim()) {
    formData.append("message", input.message.trim());
  }
  if (input.file) {
    formData.append("file", input.file);
  }
  if (input.walletAddress) {
    formData.append("wallet_address", input.walletAddress);
  }
  if (input.autoCreate) {
    formData.append("auto_create", "true");
  }

  const response = await fetch(`${AGENT_API_URL}/orchestrate`, {
    method: "POST",
    credentials: "include",
    body: formData,
  });

  return parseResponse<OrchestrationResult>(response);
}

export async function getSession(): Promise<CreationSession | null> {
  const response = await fetch(`${AGENT_API_URL}/session`, {
    method: "GET",
    credentials: "include",
  });

  const body = await parseResponse<{ session: CreationSession | null }>(response);
  return body.session;
}

export async function assistCertificateForm(input: {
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
}): Promise<FormAssistResult> {
  const response = await fetch(`${AGENT_API_URL}/orchestrate/form-assist`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  return parseResponse<FormAssistResult>(response);
}

export async function resetSession(): Promise<void> {
  const response = await fetch(`${AGENT_API_URL}/session/reset`, {
    method: "POST",
    credentials: "include",
  });
  await parseResponse<{ message: string }>(response);
}
