export type CertificateCategory =
  | "education"
  | "employment"
  | "skill"
  | "compliance"
  | "award";

export interface CertificateLayoutRecommendation {
  style: string;
  orientation: "portrait" | "landscape";
  section_order: string[];
  visual_emphasis: string[];
}

export interface MetadataFieldDefinition {
  key: string;
  type: "string" | "number" | "boolean" | "date" | "array" | "object";
  required: boolean;
  source: "system" | "computed" | "certificate_data";
  description: string;
}

export interface MetadataStructureRecommendation {
  version: string;
  fields: MetadataFieldDefinition[];
}

export interface ValidityRecommendation {
  mode: "no_expiry" | "fixed_window" | "relative_duration";
  valid_from?: string;
  valid_until?: string;
  duration_days?: number;
  rationale: string;
}

export interface ContentIntelligence {
  suggested_title: string;
  suggested_description: string;
  suggested_issuer_claim: string;
  validity: ValidityRecommendation;
  ambiguity_flags: string[];
  weak_claim_flags: string[];
}

export interface CertificateSchema {
  category: CertificateCategory;
  class_name: string;
  use_case: string;
  required_fields: string[];
  optional_fields: string[];
  expiry_recommended: boolean;
  revocation_required: boolean;
  warnings: string[];
  strength_score: number;
  classification_confidence: number;
  layout_recommendation: CertificateLayoutRecommendation;
  metadata_structure: MetadataStructureRecommendation;
  content_intelligence: ContentIntelligence;
}
