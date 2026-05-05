import { OrchestrationContext } from "../types";
import { calculateStrength } from "../strengthCalculator";
import { StageResult } from "../../execution/stage.types";
import { createHash } from "crypto";

interface CertificateResult {
  totalRows: number;
  validCount: number;
  invalidCount: number;
  validCertificates: any[];
  invalidRows: any[];
}

export async function creationStage(
  ctx: OrchestrationContext,
): Promise<StageResult> {
  const session = ctx.session;

  if (!session?.schema || !session?.mappingConfirmed) {
    return {
      nextStage: "mapping_review",
      response: {
        stage: "mapping_review",
        message: "Mapping must be confirmed before creation.",
        required_action: { type: "confirm_mapping" },
      },
    };
  }

  // Check for creation trigger
  const shouldCreate =
    !!ctx.autoCreate ||
    ctx.message?.toLowerCase().includes("create") ||
    ctx.message?.toLowerCase().includes("generate") ||
    ctx.message?.toLowerCase().includes("yes");

  if (!shouldCreate) {
    return {
      nextStage: "ready_for_creation",
      response: {
        stage: "ready_for_creation",
        message: "Say 'create' to generate certificates.",
        strength: session.strength,
        required_action: { type: "create_certificates" },
      },
    };
  }

  // Generate certificates with deterministic commitment hashes.
  // Wallet-side issuance will use these hashes directly.
  const result = generateCertificates(session);

  // Calculate integrity score
  const integrityScore =
    result.totalRows > 0
      ? Math.round((result.validCount / result.totalRows) * 100)
      : 0;

  // Build updated session for strength calculation
  const baseStrength = session.strength || {
    intent: 0,
    structure: 0,
    data: 0,
    integrity: 0,
    overall: 0,
  };

  const updatedSession = {
    ...session,
    generatedCertificates: {
      totalRows: result.totalRows,
      validCount: result.validCount,
      invalidCount: result.invalidCount,
      validCertificates: result.validCertificates,
      invalidRows: result.invalidRows,
    },
    strength: {
      ...baseStrength,
      integrity: integrityScore,
    },
  };

  const strength = calculateStrength(updatedSession, "creation");

  const sessionPatch = {
    generatedCertificates: {
      totalRows: result.totalRows,
      validCount: result.validCount,
      invalidCount: result.invalidCount,
      validCertificates: result.validCertificates,
      invalidRows: result.invalidRows,
    },
    strength,
  };

  return {
    nextStage: "completed",
    sessionPatch,
    response: {
      stage: "completed",
      message:
        `Generated ${result.validCount} valid certificates. ` +
        `${result.invalidCount} rows had data errors. ` +
        `Use issuer wallet to issue ${result.validCount} prepared commitment hashes on-chain.`,
      strength,
      category: session.schema.category,
      class_name: session.schema.class_name,
      classification_confidence: session.schema.classification_confidence,
      required_fields: session.schema.required_fields,
      optional_fields: session.schema.optional_fields,
      layout_recommendation: session.schema.layout_recommendation,
      metadata_structure: session.schema.metadata_structure,
      content_intelligence: session.schema.content_intelligence,
      required_action: { type: "completed" },
    },
  };
}

function generateCertificates(session: any): CertificateResult {
  const {
    required_fields,
    optional_fields,
    category,
    class_name,
    use_case,
    expiry_recommended,
    revocation_required,
  } = session.schema;

  const rows = session.excelData || [];
  const mapped = session.mappedFields || {};
  const resolved = session.resolvedFields || {};

  const validCertificates: any[] = [];
  const invalidRows: any[] = [];

  for (const [index, row] of rows.entries()) {
    const certificateData: Record<string, any> = {};
    const rowErrors: string[] = [];

    // Process required fields
    for (const field of required_fields) {
      const resolvedValue = getFieldValue(field, row, mapped, resolved);
      if (!resolvedValue.ok) {
        rowErrors.push(resolvedValue.error);
        continue;
      }
      certificateData[field] = resolvedValue.value;
    }

    // Process optional fields
    for (const field of optional_fields || []) {
      const optionalValue = getFieldValue(field, row, mapped, resolved);
      if (optionalValue.ok && isPresent(optionalValue.value)) {
        certificateData[field] = optionalValue.value;
      }
    }

    if (rowErrors.length > 0) {
      invalidRows.push({
        row_index: index,
        row_number: index + 2,
        row_preview: row,
        errors: rowErrors,
      });
      continue;
    }

    validCertificates.push({
      row_index: index,
      row_number: index + 2,
      metadata: {
        category,
        class_name,
        use_case,
        commitment_hash: buildCommitmentHash(index, {
          category,
          class_name,
          use_case,
          expiry_recommended,
          revocation_required,
        }, certificateData),
        expiry_recommended,
        revocation_required,
        schema_version: session.schema.metadata_structure?.version || "1.1.0-dynamic",
        layout_recommendation: session.schema.layout_recommendation,
        validity: session.schema.content_intelligence?.validity,
        issuer_claim: session.schema.content_intelligence?.suggested_issuer_claim,
      },
      data: certificateData,
    });
  }

  return {
    totalRows: rows.length,
    validCount: validCertificates.length,
    invalidCount: invalidRows.length,
    validCertificates,
    invalidRows,
  };
}

function buildCommitmentHash(
  rowIndex: number,
  metadata: Record<string, unknown>,
  data: Record<string, unknown>,
): `0x${string}` {
  const canonicalPayload = JSON.stringify({
    row_index: rowIndex,
    metadata,
    data,
  });

  const digest = createHash("sha256").update(canonicalPayload).digest("hex");
  return `0x${digest}`;
}

function getFieldValue(
  field: string,
  row: Record<string, any>,
  mapped: Record<string, string>,
  resolved: Record<string, { mode: string; value: any }>,
): { ok: true; value: any } | { ok: false; error: string } {
  const mappedField = mapped[field];
  if (mappedField && mappedField !== "__GLOBAL__") {
    const value = row[mappedField];
    if (isPresent(value)) {
      return { ok: true, value: normalizeValue(value) };
    }
    return { ok: false, error: `Missing value for required field: ${field}` };
  }

  if (resolved[field]?.mode === "global" && isPresent(resolved[field].value)) {
    return {
      ok: true,
      value: normalizeValue(resolved[field].value),
    };
  }

  if (resolved[field]?.mode === "per_row") {
    return { ok: false, error: `Per-row value required for: ${field}` };
  }

  return { ok: false, error: `Unresolved required field: ${field}` };
}

function normalizeValue(value: unknown): unknown {
  if (typeof value !== "string") {
    return value;
  }

  return value.trim();
}

function isPresent(value: unknown): boolean {
  if (value === null || value === undefined) {
    return false;
  }
  if (typeof value === "string") {
    return value.trim().length > 0;
  }
  return true;
}
