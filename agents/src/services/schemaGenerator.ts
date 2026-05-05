import { callLLM } from "./llm.service";
import {
  ALLOWED_CATEGORIES,
  BASE_SCHEMAS,
  CATEGORY_KEYWORDS,
  ISSUER_HINTS,
} from "../../constraints/constraints";
import {
  CertificateCategory,
  CertificateLayoutRecommendation,
  CertificateSchema,
  ContentIntelligence,
  MetadataFieldDefinition,
  MetadataStructureRecommendation,
  ValidityRecommendation,
} from "../types/certificateSchema";

const VAGUE_TERMS = [
  "participation",
  "recognition",
  "achievement",
  "contribution",
];

const MAX_REQUIRED_FIELDS = 14;
const MAX_OPTIONAL_FIELDS = 14;

const WARNING_SYSTEM_PROMPT = `
You analyze certificate intent text for clarity issues ONLY if they are clearly ambiguous.

Do NOT flag issues when:
- The participant is clearly mentioned (e.g. "students", "employees")
- The skill/course is clearly stated
- The intent is understandable

Only flag:
- True ambiguity
- Missing time reference if completely absent
- Extremely vague wording

Return JSON only:
{
  "warnings": string[]
}
`;

const DYNAMIC_SCHEMA_SYSTEM_PROMPT = `
You design dynamic certificate schemas.

Return JSON only:
{
  "required_fields": ["snake_case"],
  "optional_fields": ["snake_case"],
  "layout_recommendation": {
    "style": "string",
    "orientation": "portrait|landscape",
    "section_order": ["string"],
    "visual_emphasis": ["string"]
  },
  "metadata_structure": {
    "version": "string",
    "fields": [
      {
        "key": "snake_case",
        "type": "string|number|boolean|date|array|object",
        "required": true,
        "source": "system|computed|certificate_data",
        "description": "string"
      }
    ]
  },
  "content_intelligence": {
    "suggested_title": "string",
    "suggested_description": "string",
    "suggested_issuer_claim": "string",
    "validity": {
      "mode": "no_expiry|fixed_window|relative_duration",
      "valid_from": "string",
      "valid_until": "string",
      "duration_days": 365,
      "rationale": "string"
    },
    "ambiguity_flags": ["string"],
    "weak_claim_flags": ["string"]
  }
}

Rules:
- Keep field keys machine-safe snake_case.
- Include only fields clearly justified by issuer type + intent.
- Do not repeat fields.
- Avoid placeholders like "field_1".
`;

interface DynamicLLMSuggestion {
  required_fields?: string[];
  optional_fields?: string[];
  layout_recommendation?: Partial<CertificateLayoutRecommendation>;
  metadata_structure?: {
    version?: string;
    fields?: Array<Partial<MetadataFieldDefinition>>;
  };
  content_intelligence?: {
    suggested_title?: string;
    suggested_description?: string;
    suggested_issuer_claim?: string;
    validity?: Partial<ValidityRecommendation>;
    ambiguity_flags?: string[];
    weak_claim_flags?: string[];
  };
}

export async function generateSchema(
  issuerType: string,
  intentDescription: string,
): Promise<CertificateSchema> {
  const classificationPrompt = `
Issuer Type:
${issuerType}

Certificate Intent:
${intentDescription}
`;

  const deterministic = classifyDeterministically(issuerType, intentDescription);
  let llmCategory: CertificateCategory | null = null;

  try {
    const classificationResult = await callLLM(
      `
You are a strict certificate classification engine.

Classify intent into exactly ONE of:
education
employment
skill
compliance
award

Return JSON only:
{ "category": "string" }
`,
      classificationPrompt,
    );

    const candidateCategory = String(classificationResult?.category || "")
      .trim()
      .toLowerCase() as CertificateCategory;

    if (ALLOWED_CATEGORIES.includes(candidateCategory)) {
      llmCategory = candidateCategory;
    }
  } catch {
    llmCategory = null;
  }

  const category = resolveCategory(deterministic.category, llmCategory);
  const baseSchema = BASE_SCHEMAS[category as keyof typeof BASE_SCHEMAS];

  const ruleWarnings = ruleBasedWarnings(intentDescription);
  const llmWarnings = await resolveLLMWarnings(intentDescription);

  const heuristics = inferDynamicFields(category, intentDescription, issuerType);
  const dynamicSuggestion = await resolveDynamicSuggestion({
    issuerType,
    intentDescription,
    category,
    baseRequired: baseSchema.required_fields,
    baseOptional: baseSchema.optional_fields,
  });

  const required_fields = mergeFieldSets(
    baseSchema.required_fields,
    heuristics.required_fields,
    dynamicSuggestion?.required_fields || [],
    MAX_REQUIRED_FIELDS,
  );

  const optional_fields = mergeFieldSets(
    baseSchema.optional_fields,
    heuristics.optional_fields,
    dynamicSuggestion?.optional_fields || [],
    MAX_OPTIONAL_FIELDS,
    new Set(required_fields),
  );

  const layout_recommendation = mergeLayoutRecommendation(
    buildLayoutRecommendation(category, intentDescription),
    sanitizeLayout(dynamicSuggestion?.layout_recommendation),
  );

  const validity = mergeValidityRecommendation(
    deriveValidityRecommendation(category, intentDescription),
    sanitizeValidity(dynamicSuggestion?.content_intelligence?.validity),
  );

  const baselineContent = buildContentIntelligence({
    category,
    issuerType,
    intentDescription,
    warnings: mergeWarnings(ruleWarnings, llmWarnings),
    validity,
  });

  const content_intelligence = mergeContentIntelligence(
    baselineContent,
    sanitizeContent(dynamicSuggestion?.content_intelligence),
  );

  const metadata_structure = mergeMetadataStructure(
    buildMetadataStructure({
      category,
      requiredFields: required_fields,
      optionalFields: optional_fields,
      validity: content_intelligence.validity,
    }),
    sanitizeMetadata(dynamicSuggestion?.metadata_structure),
    required_fields,
    optional_fields,
  );

  const combinedWarnings = mergeWarnings(
    mergeWarnings(ruleWarnings, llmWarnings),
    [
      ...content_intelligence.ambiguity_flags,
      ...content_intelligence.weak_claim_flags,
    ],
  );

  const strengthScore = computeStrengthScore(
    ruleWarnings,
    llmWarnings,
    content_intelligence.weak_claim_flags,
  );

  const confidence = computeClassificationConfidence(
    deterministic.category,
    deterministic.scoreGap,
    llmCategory,
    category,
  );

  return {
    category,
    class_name: toClassName(category),
    use_case: summarizeUseCase(intentDescription),
    required_fields,
    optional_fields,
    expiry_recommended:
      content_intelligence.validity.mode !== "no_expiry" ||
      baseSchema.expiry_recommended,
    revocation_required: baseSchema.revocation_required,
    warnings: combinedWarnings,
    strength_score: strengthScore,
    classification_confidence: confidence,
    layout_recommendation,
    metadata_structure,
    content_intelligence,
  };
}

async function resolveLLMWarnings(intentDescription: string): Promise<string[]> {
  try {
    const warningResult = await callLLM(
      WARNING_SYSTEM_PROMPT,
      `Certificate Intent:\n${intentDescription}`,
    );

    if (Array.isArray(warningResult?.warnings)) {
      return warningResult.warnings
        .map((value: unknown) => String(value || "").trim())
        .filter(Boolean)
        .slice(0, 4);
    }
  } catch {
    return [];
  }

  return [];
}

async function resolveDynamicSuggestion(input: {
  issuerType: string;
  intentDescription: string;
  category: CertificateCategory;
  baseRequired: string[];
  baseOptional: string[];
}): Promise<DynamicLLMSuggestion | null> {
  try {
    const result = await callLLM(
      DYNAMIC_SCHEMA_SYSTEM_PROMPT,
      `
Issuer Type:
${input.issuerType}

Category:
${input.category}

Intent:
${input.intentDescription}

Seed Required Fields:
${input.baseRequired.join(", ")}

Seed Optional Fields:
${input.baseOptional.join(", ")}
`,
    );

    return (result || null) as DynamicLLMSuggestion | null;
  } catch {
    return null;
  }
}

function hasTimeReference(text: string): boolean {
  const lower = text.toLowerCase();
  const durationRegex = /\b\d+\s*(year|month|day|week)s?\b/;
  const dateRegex = /\b\d{4}\b/;
  const keywords = ["valid until", "valid from", "duration", "period", "expires"];

  return (
    durationRegex.test(lower) ||
    dateRegex.test(lower) ||
    keywords.some((keyword) => lower.includes(keyword))
  );
}

function ruleBasedWarnings(intent: string): string[] {
  const lower = intent.toLowerCase();
  const warnings: string[] = [];

  for (const term of VAGUE_TERMS) {
    if (lower.includes(term)) {
      warnings.push(`Vague term detected: "${term}"`);
    }
  }

  if (!hasTimeReference(intent)) {
    warnings.push("No clear time reference detected.");
  }

  if (!lower.includes("issue") && !lower.includes("awarded")) {
    warnings.push("Issuance context is unclear.");
  }

  if (!/\b(verified|assessed|audited|evaluated|passed|completed)\b/i.test(intent)) {
    warnings.push("Evidence verb is missing (verified/assessed/completed).");
  }

  return warnings;
}

function mergeWarnings(left: string[], right: string[]): string[] {
  return Array.from(
    new Set(
      [...left, ...right]
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  ).slice(0, 10);
}

function computeStrengthScore(
  ruleWarnings: string[],
  llmWarnings: string[],
  weakClaimFlags: string[],
): number {
  const rulePenalty = ruleWarnings.length * 12;
  const llmPenalty = llmWarnings.length * 5;
  const weakClaimPenalty = weakClaimFlags.length * 6;
  const score = 100 - rulePenalty - llmPenalty - weakClaimPenalty;
  return Math.max(score, 40);
}

function inferDynamicFields(
  category: CertificateCategory,
  intentDescription: string,
  issuerType: string,
): { required_fields: string[]; optional_fields: string[] } {
  const text = `${issuerType} ${intentDescription}`.toLowerCase();
  const required = new Set<string>();
  const optional = new Set<string>();

  if (/\b(license|licence|registration|credential id|certificate id)\b/.test(text)) {
    required.add("credential_id");
  }

  if (/\b(score|grade|marks|percentage|gpa|cgpa)\b/.test(text)) {
    optional.add("score");
  }

  if (/\b(batch|cohort)\b/.test(text)) {
    optional.add("cohort");
  }

  if (/\b(location|campus|branch|site)\b/.test(text)) {
    optional.add("location");
  }

  if (/\b(instructor|trainer|mentor)\b/.test(text)) {
    optional.add("instructor_name");
  }

  if (/\b(project|thesis|capstone)\b/.test(text)) {
    optional.add("project_title");
  }

  if (/\b(department|division|team)\b/.test(text)) {
    optional.add("department");
  }

  if (/\b(employee id|student id|candidate id|participant id)\b/.test(text)) {
    optional.add("recipient_id");
  }

  if (/\b(hours?|duration|weeks?|months?|years?)\b/.test(text)) {
    optional.add("duration");
  }

  if (
    category === "compliance" &&
    /\b(iso|standard|regulation|framework|control)\b/.test(text)
  ) {
    required.add("standard_version");
    optional.add("audit_scope");
  }

  if (category === "employment" && /\b(internship|probation|contract)\b/.test(text)) {
    optional.add("employment_type");
  }

  return {
    required_fields: Array.from(required),
    optional_fields: Array.from(optional),
  };
}

function buildLayoutRecommendation(
  category: CertificateCategory,
  intentDescription: string,
): CertificateLayoutRecommendation {
  const text = intentDescription.toLowerCase();
  const orientation: "portrait" | "landscape" = /\b(transcript|scorecard|detailed|semester|module|breakdown|table)\b/.test(
    text,
  )
    ? "landscape"
    : "portrait";

  const styleByCategory: Record<CertificateCategory, string> = {
    education: "formal-academic",
    employment: "corporate-credential",
    skill: "modern-badge",
    compliance: "audit-formal",
    award: "ceremonial",
  };

  const emphasisByCategory: Record<CertificateCategory, string[]> = {
    education: ["program_title", "institution_name", "dates"],
    employment: ["role", "organization", "employment_period"],
    skill: ["skill_name", "assessment_outcome", "issuer"],
    compliance: ["standard", "validity_window", "certification_body"],
    award: ["award_title", "recipient_name", "awarding_body"],
  };

  return {
    style: styleByCategory[category],
    orientation,
    section_order: [
      "header",
      "recipient_identity",
      "claim_statement",
      "evidence",
      "validity",
      "issuer_attestation",
      "verification",
      "footer",
    ],
    visual_emphasis: emphasisByCategory[category],
  };
}

function deriveValidityRecommendation(
  category: CertificateCategory,
  intentDescription: string,
): ValidityRecommendation {
  const lower = intentDescription.toLowerCase();

  if (/\b(lifetime|permanent|no expiry|without expiry)\b/.test(lower)) {
    return {
      mode: "no_expiry",
      rationale: "Intent explicitly indicates no expiry.",
    };
  }

  const durationMatch = lower.match(/\b(\d+)\s*(day|week|month|year)s?\b/);
  if (durationMatch) {
    const amount = Number(durationMatch[1]);
    const unit = durationMatch[2];
    const multiplier =
      unit === "day" ? 1 : unit === "week" ? 7 : unit === "month" ? 30 : 365;

    return {
      mode: "relative_duration",
      duration_days: amount * multiplier,
      valid_from: "issue_date",
      rationale: `Intent defines a relative validity duration (${amount} ${unit}(s)).`,
    };
  }

  const dateIso = intentDescription.match(/\b\d{4}-\d{2}-\d{2}\b/g) || [];
  if (/\b(valid until|expires|expiry|valid through|valid to)\b/.test(lower)) {
    return {
      mode: "fixed_window",
      valid_from: "issue_date",
      valid_until: dateIso[0] || "specified_by_issuer",
      rationale: "Intent indicates an explicit validity end date/window.",
    };
  }

  if (category === "compliance") {
    return {
      mode: "fixed_window",
      valid_from: "issue_date",
      valid_until: "issue_date_plus_1_year",
      rationale: "Compliance certificates are typically time-bound.",
    };
  }

  if (category === "skill") {
    return {
      mode: "relative_duration",
      duration_days: 365,
      valid_from: "issue_date",
      rationale: "Skill credentials commonly expire and require refresh.",
    };
  }

  return {
    mode: "no_expiry",
    rationale: "No explicit validity constraints were detected.",
  };
}

function buildContentIntelligence(input: {
  category: CertificateCategory;
  issuerType: string;
  intentDescription: string;
  warnings: string[];
  validity: ValidityRecommendation;
}): ContentIntelligence {
  const suggested_title = buildSuggestedTitle(
    input.category,
    input.intentDescription,
  );
  const suggested_description = buildSuggestedDescription(
    input.intentDescription,
    input.issuerType,
  );
  const suggested_issuer_claim = buildIssuerClaim(
    input.category,
    input.issuerType,
    input.intentDescription,
  );

  const ambiguity_flags = input.warnings.filter((warning) =>
    /ambig|unclear|missing|vague|time reference/i.test(warning),
  );
  const weak_claim_flags = deriveWeakClaimFlags(
    input.intentDescription,
    input.category,
  );

  return {
    suggested_title,
    suggested_description,
    suggested_issuer_claim,
    validity: input.validity,
    ambiguity_flags,
    weak_claim_flags,
  };
}

function buildSuggestedTitle(
  category: CertificateCategory,
  intentDescription: string,
): string {
  const focus = extractFocusPhrase(intentDescription);
  const fallbackByCategory: Record<CertificateCategory, string> = {
    education: "Academic Achievement Certificate",
    employment: "Employment Verification Certificate",
    skill: "Skill Proficiency Certificate",
    compliance: "Compliance Certification",
    award: "Award of Recognition",
  };

  if (!focus) {
    return fallbackByCategory[category];
  }

  if (/certificate/i.test(focus)) {
    return toTitleCase(focus);
  }

  const label =
    category === "award"
      ? `${focus} Award`
      : category === "compliance"
        ? `${focus} Compliance Certificate`
        : `${focus} Certificate`;

  return toTitleCase(label);
}

function buildSuggestedDescription(intentDescription: string, issuerType: string): string {
  const conciseIntent = summarizeUseCase(intentDescription).replace(/\.+$/, "");
  const issuer = issuerType.trim() || "the issuing authority";
  return `This certificate verifies ${conciseIntent}, as confirmed by ${issuer}.`;
}

function buildIssuerClaim(
  category: CertificateCategory,
  issuerType: string,
  intentDescription: string,
): string {
  const issuer = issuerType.trim() || "the issuer";
  const claimObject = extractFocusPhrase(intentDescription).toLowerCase() || "the stated requirements";
  const verbByCategory: Record<CertificateCategory, string> = {
    education: "has successfully completed",
    employment: "has fulfilled",
    skill: "has demonstrated",
    compliance: "has met",
    award: "has been recognized for",
  };

  return `${issuer} certifies that the recipient ${verbByCategory[category]} ${claimObject}.`;
}

function deriveWeakClaimFlags(
  intentDescription: string,
  category: CertificateCategory,
): string[] {
  const lower = intentDescription.toLowerCase();
  const flags: string[] = [];

  if (VAGUE_TERMS.some((term) => lower.includes(term))) {
    flags.push("Claim wording is vague and may be hard to verify.");
  }

  if (!/\b(verified|assessed|audited|evaluated|exam|passed|completed)\b/.test(lower)) {
    flags.push("Claim lacks explicit assessment or verification language.");
  }

  if (!/\b\d+\b/.test(lower) && !/\b(score|grade|hours|level|standard)\b/.test(lower)) {
    flags.push("Claim does not include measurable evidence (score, duration, level, or standard).");
  }

  if (
    category === "compliance" &&
    !/\b(iso|regulation|standard|framework|policy|control)\b/.test(lower)
  ) {
    flags.push("Compliance claim does not reference a concrete standard or policy.");
  }

  return Array.from(new Set(flags)).slice(0, 4);
}

function buildMetadataStructure(input: {
  category: CertificateCategory;
  requiredFields: string[];
  optionalFields: string[];
  validity: ValidityRecommendation;
}): MetadataStructureRecommendation {
  const fields: MetadataFieldDefinition[] = [
    {
      key: "schema_version",
      type: "string",
      required: true,
      source: "system",
      description: "Schema version used to construct this certificate payload.",
    },
    {
      key: "category",
      type: "string",
      required: true,
      source: "system",
      description: "Detected certificate category/domain.",
    },
    {
      key: "class_name",
      type: "string",
      required: true,
      source: "system",
      description: "Human-readable class name for display and indexing.",
    },
    {
      key: "commitment_hash",
      type: "string",
      required: true,
      source: "computed",
      description: "Deterministic hash commitment for on-chain issuance.",
    },
    {
      key: "validity_mode",
      type: "string",
      required: true,
      source: "computed",
      description: `Validity strategy (${input.validity.mode}).`,
    },
  ];

  for (const field of input.requiredFields) {
    fields.push({
      key: field,
      type: inferFieldType(field),
      required: true,
      source: "certificate_data",
      description: `Required certificate data field: ${field}.`,
    });
  }

  for (const field of input.optionalFields) {
    fields.push({
      key: field,
      type: inferFieldType(field),
      required: false,
      source: "certificate_data",
      description: `Optional certificate data field: ${field}.`,
    });
  }

  return {
    version: "1.1.0-dynamic",
    fields: dedupeMetadataFields(fields),
  };
}

function sanitizeLayout(
  layout: Partial<CertificateLayoutRecommendation> | undefined,
): CertificateLayoutRecommendation | null {
  if (!layout || typeof layout !== "object") {
    return null;
  }

  const style = cleanText(layout.style);
  const orientation =
    layout.orientation === "landscape" ? "landscape" : "portrait";
  const section_order = sanitizeStringList(layout.section_order, 10);
  const visual_emphasis = sanitizeStringList(layout.visual_emphasis, 8);

  if (!style && section_order.length === 0 && visual_emphasis.length === 0) {
    return null;
  }

  return {
    style: style || "balanced",
    orientation,
    section_order,
    visual_emphasis,
  };
}

function mergeLayoutRecommendation(
  base: CertificateLayoutRecommendation,
  dynamic: CertificateLayoutRecommendation | null,
): CertificateLayoutRecommendation {
  if (!dynamic) return base;

  return {
    style: dynamic.style || base.style,
    orientation: dynamic.orientation || base.orientation,
    section_order:
      dynamic.section_order.length > 0 ? dynamic.section_order : base.section_order,
    visual_emphasis:
      dynamic.visual_emphasis.length > 0
        ? dynamic.visual_emphasis
        : base.visual_emphasis,
  };
}

function sanitizeMetadata(
  metadata: DynamicLLMSuggestion["metadata_structure"] | undefined,
): MetadataStructureRecommendation | null {
  if (!metadata || typeof metadata !== "object") {
    return null;
  }

  const version = cleanText(metadata.version) || "1.1.0-dynamic";
  const rawFields = Array.isArray(metadata.fields) ? metadata.fields : [];

  const fields = rawFields
    .map((field) => sanitizeMetadataField(field))
    .filter((field): field is MetadataFieldDefinition => !!field);

  if (fields.length === 0) {
    return null;
  }

  return {
    version,
    fields: dedupeMetadataFields(fields),
  };
}

function sanitizeMetadataField(
  field: Partial<MetadataFieldDefinition> | undefined,
): MetadataFieldDefinition | null {
  if (!field || typeof field !== "object") {
    return null;
  }

  const key = normalizeFieldName(field.key);
  if (!key) {
    return null;
  }

  const validTypes = new Set(["string", "number", "boolean", "date", "array", "object"]);
  const type = validTypes.has(String(field.type))
    ? (String(field.type) as MetadataFieldDefinition["type"])
    : inferFieldType(key);

  const validSources = new Set(["system", "computed", "certificate_data"]);
  const source = validSources.has(String(field.source))
    ? (String(field.source) as MetadataFieldDefinition["source"])
    : "certificate_data";

  return {
    key,
    type,
    required: Boolean(field.required),
    source,
    description: cleanText(field.description) || `Metadata field: ${key}`,
  };
}

function mergeMetadataStructure(
  base: MetadataStructureRecommendation,
  dynamic: MetadataStructureRecommendation | null,
  requiredFields: string[],
  optionalFields: string[],
): MetadataStructureRecommendation {
  if (!dynamic) {
    return base;
  }

  const merged = dedupeMetadataFields([...base.fields, ...dynamic.fields]);
  const requiredSet = new Set(requiredFields);
  const optionalSet = new Set(optionalFields);

  const normalized = merged.map((field) => {
    if (requiredSet.has(field.key)) {
      return { ...field, required: true, source: "certificate_data" as const };
    }
    if (optionalSet.has(field.key)) {
      return { ...field, required: false, source: "certificate_data" as const };
    }
    return field;
  });

  return {
    version: dynamic.version || base.version,
    fields: normalized,
  };
}

function sanitizeContent(
  content: DynamicLLMSuggestion["content_intelligence"] | undefined,
): Partial<ContentIntelligence> | null {
  if (!content || typeof content !== "object") {
    return null;
  }

  const suggested_title = cleanText(content.suggested_title);
  const suggested_description = cleanText(content.suggested_description);
  const suggested_issuer_claim = cleanText(content.suggested_issuer_claim);
  const validity = sanitizeValidity(content.validity);
  const ambiguity_flags = sanitizeStringList(content.ambiguity_flags, 6);
  const weak_claim_flags = sanitizeStringList(content.weak_claim_flags, 6);

  if (
    !suggested_title &&
    !suggested_description &&
    !suggested_issuer_claim &&
    !validity &&
    ambiguity_flags.length === 0 &&
    weak_claim_flags.length === 0
  ) {
    return null;
  }

  return {
    suggested_title,
    suggested_description,
    suggested_issuer_claim,
    validity: validity || undefined,
    ambiguity_flags,
    weak_claim_flags,
  };
}

function mergeContentIntelligence(
  base: ContentIntelligence,
  dynamic: Partial<ContentIntelligence> | null,
): ContentIntelligence {
  if (!dynamic) {
    return base;
  }

  return {
    suggested_title: dynamic.suggested_title || base.suggested_title,
    suggested_description:
      dynamic.suggested_description || base.suggested_description,
    suggested_issuer_claim:
      dynamic.suggested_issuer_claim || base.suggested_issuer_claim,
    validity: mergeValidityRecommendation(base.validity, dynamic.validity || null),
    ambiguity_flags: mergeWarnings(base.ambiguity_flags, dynamic.ambiguity_flags || []),
    weak_claim_flags: mergeWarnings(base.weak_claim_flags, dynamic.weak_claim_flags || []),
  };
}

function sanitizeValidity(
  validity: Partial<ValidityRecommendation> | undefined,
): ValidityRecommendation | null {
  if (!validity || typeof validity !== "object") {
    return null;
  }

  const modeValue = String(validity.mode || "");
  const mode =
    modeValue === "fixed_window" || modeValue === "relative_duration" || modeValue === "no_expiry"
      ? modeValue
      : null;

  if (!mode) {
    return null;
  }

  const duration =
    Number.isFinite(Number(validity.duration_days)) && Number(validity.duration_days) > 0
      ? Math.round(Number(validity.duration_days))
      : undefined;

  return {
    mode,
    valid_from: cleanText(validity.valid_from),
    valid_until: cleanText(validity.valid_until),
    duration_days: duration,
    rationale: cleanText(validity.rationale) || "Validity inferred from intent.",
  };
}

function mergeValidityRecommendation(
  base: ValidityRecommendation,
  dynamic: ValidityRecommendation | null,
): ValidityRecommendation {
  if (!dynamic) return base;

  return {
    mode: dynamic.mode || base.mode,
    valid_from: dynamic.valid_from || base.valid_from,
    valid_until: dynamic.valid_until || base.valid_until,
    duration_days: dynamic.duration_days || base.duration_days,
    rationale: dynamic.rationale || base.rationale,
  };
}

function classifyDeterministically(
  issuerType: string,
  intentDescription: string,
): { category: CertificateCategory; scoreGap: number } {
  const text = `${issuerType} ${intentDescription}`.toLowerCase();
  const categories = ALLOWED_CATEGORIES as CertificateCategory[];

  const scores = categories.map((category) => {
    const keywordHits = (CATEGORY_KEYWORDS[category] || []).reduce(
      (count, keyword) => count + (text.includes(keyword) ? 1 : 0),
      0,
    );
    const issuerHits = (ISSUER_HINTS[category] || []).reduce(
      (count, keyword) =>
        count + (issuerType.toLowerCase().includes(keyword) ? 1 : 0),
      0,
    );

    return {
      category,
      score: keywordHits * 2 + issuerHits * 3,
    };
  });

  scores.sort((a, b) => b.score - a.score);
  const top = scores[0];
  const second = scores[1] || { score: 0 };

  return {
    category: top.category,
    scoreGap: top.score - second.score,
  };
}

function resolveCategory(
  deterministic: CertificateCategory,
  llmCategory: CertificateCategory | null,
): CertificateCategory {
  if (!llmCategory) return deterministic;
  if (llmCategory === deterministic) return llmCategory;
  return deterministic;
}

function computeClassificationConfidence(
  deterministic: CertificateCategory,
  scoreGap: number,
  llmCategory: CertificateCategory | null,
  finalCategory: CertificateCategory,
): number {
  let confidence = 65 + Math.min(scoreGap * 7, 20);

  if (!llmCategory) {
    confidence -= 8;
  } else if (llmCategory === deterministic && finalCategory === llmCategory) {
    confidence += 10;
  } else if (llmCategory !== finalCategory) {
    confidence -= 10;
  }

  return Math.max(50, Math.min(98, confidence));
}

function summarizeUseCase(intentDescription: string): string {
  const clean = intentDescription.replace(/\s+/g, " ").trim();
  if (clean.length <= 180) {
    return clean;
  }
  return `${clean.slice(0, 177)}...`;
}

function toClassName(category: CertificateCategory): string {
  return `${category[0].toUpperCase()}${category.slice(1)} Certificate`;
}

function mergeFieldSets(
  ...args: Array<string[] | number | Set<string>>
): string[] {
  let maxSize = 12;
  let forbidden = new Set<string>();
  const buffers: string[][] = [];

  for (const arg of args) {
    if (typeof arg === "number") {
      maxSize = arg;
      continue;
    }
    if (arg instanceof Set) {
      forbidden = arg;
      continue;
    }
    buffers.push(arg);
  }

  const merged: string[] = [];
  for (const buffer of buffers) {
    for (const rawField of buffer || []) {
      const field = normalizeFieldName(rawField);
      if (!field || forbidden.has(field)) continue;
      if (!merged.includes(field)) {
        merged.push(field);
      }
      if (merged.length >= maxSize) {
        return merged;
      }
    }
  }

  return merged;
}

function normalizeFieldName(value: unknown): string | null {
  if (typeof value !== "string") return null;

  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");

  if (!normalized) return null;

  const safe = /^\d/.test(normalized) ? `field_${normalized}` : normalized;
  if (!/^[a-z][a-z0-9_]{1,63}$/.test(safe)) return null;
  if (/^field_\d+$/.test(safe)) return null;
  return safe;
}

function sanitizeStringList(value: unknown, maxSize: number): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    const clean = cleanText(item);
    if (!clean) continue;
    if (!out.includes(clean)) {
      out.push(clean);
    }
    if (out.length >= maxSize) {
      break;
    }
  }
  return out;
}

function dedupeMetadataFields(fields: MetadataFieldDefinition[]): MetadataFieldDefinition[] {
  const out: MetadataFieldDefinition[] = [];
  for (const field of fields) {
    if (!out.some((existing) => existing.key === field.key)) {
      out.push(field);
    }
  }
  return out.slice(0, 40);
}

function inferFieldType(
  fieldKey: string,
): MetadataFieldDefinition["type"] {
  const lower = fieldKey.toLowerCase();

  if (/(date|valid_from|valid_until|expires|expiry|issued_on|awarded_on)/.test(lower)) {
    return "date";
  }
  if (/(score|grade|percentage|hours|duration|count|number|gpa|cgpa)/.test(lower)) {
    return "number";
  }
  if (/^(is_|has_)/.test(lower) || /(revoked|verified|valid)/.test(lower)) {
    return "boolean";
  }
  if (/(details|metadata|attributes|data)/.test(lower)) {
    return "object";
  }
  return "string";
}

function extractFocusPhrase(intentDescription: string): string {
  const clean = intentDescription
    .replace(/\s+/g, " ")
    .replace(/\.$/, "")
    .trim();
  if (!clean) return "";

  const lower = clean.toLowerCase();
  const withoutLead = lower
    .replace(/^(need|create|issue|generate|build)\s+/i, "")
    .replace(/\b(certificate|certification)\b\s*(for|of)?\s*/i, "")
    .trim();

  const candidate = withoutLead || clean;
  const firstClause = candidate.split(/[.,;:]/)[0].trim();
  return firstClause.length > 100 ? `${firstClause.slice(0, 97)}...` : firstClause;
}

function toTitleCase(value: string): string {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

function cleanText(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const clean = value.replace(/\s+/g, " ").trim();
  return clean || undefined;
}
