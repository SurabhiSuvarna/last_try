// src/state/session.model.ts

export type Stage =
  | "init"
  | "awaiting_issuer_identity"
  | "awaiting_intent"
  | "intent_classified"
  | "mapping_review"
  | "ready_for_creation"
  | "completed";

export interface Strength {
  intent: number;
  structure: number;
  data: number;
  integrity: number;
  overall: number;
}

export interface ExecutionTraceEntry {
  stage: Stage;
  timestamp: number;
  requestId: string;
  strengthSnapshot?: Strength;
}

export interface CreationSession {
  version: number;               // optimistic locking
  stage: Stage;
  wallet_address?: string;
  autoCreate?: boolean;

  issuer_type?: string;
  intent_description?: string;
  category?: string;
  schema?: CertificateSchema;

  excelData?: any[];
  mappedFields?: Record<string, string>;
  mappingConfidence?: Record<string, number>;
  missingFields?: string[];
  resolvedFields?: Record<string, any>;
  mappingConfirmed?: boolean;

  strength?: Strength;

  generatedCertificates?: {
    totalRows: number;
    validCount: number;
    invalidCount: number;
    issuedCount?: number;
    failedIssueCount?: number;
    validCertificates?: any[];
    invalidRows?: any[];
    issuanceFailures?: any[];
  };

  executionTrace?: ExecutionTraceEntry[];
}
import { CertificateSchema } from "../types/certificateSchema";
