import type { Stage } from "../state/session";
import type {
  CertificateLayoutRecommendation,
  ContentIntelligence,
  MetadataStructureRecommendation,
} from "../types/certificateSchema";

export interface OrchestrationResult {
  stage: string;
  message: string;
  strength?: {
    intent: number;
    structure: number;
    data: number;
    integrity: number;
    overall: number;
  };
  detected_columns?: string[];
  proposed_mapping?: Record<string, string>;
  mapping_confidence?: Record<string, number>;
  missing_required_fields?: string[];
  category?: string;
  class_name?: string;
  classification_confidence?: number;
  required_fields?: string[];
  optional_fields?: string[];
  layout_recommendation?: CertificateLayoutRecommendation;
  metadata_structure?: MetadataStructureRecommendation;
  content_intelligence?: ContentIntelligence;
  required_action: {
    type: string;
  };
}

export interface OrchestrationContext {
  stage: Stage;
  message?: string;
  file?: Express.Multer.File;
  session: any;
  walletAddress?: string;
  autoCreate?: boolean;
  // Legacy route support: mapping overrides from confirm controller
  mappingOverrides?: Record<string, string>;
}
