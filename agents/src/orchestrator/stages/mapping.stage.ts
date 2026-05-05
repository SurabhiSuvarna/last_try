import { OrchestrationContext } from "../types";
import { parseFile } from "../../services/fileParser.service";
import { mapFields } from "../../services/mapping.service";
import { calculateStrength } from "../strengthCalculator";
import { StageResult } from "../../execution/stage.types";
import fs from "fs";

export async function mappingStage(
  ctx: OrchestrationContext,
): Promise<StageResult> {
  const session = ctx.session;

  if (!session || !session.schema) {
    return {
      nextStage: "init",
      requiresInput: true,
      response: {
        stage: "init",
        message: "Session invalid. Please restart.",
        required_action: { type: "provide_issuer_identity" },
      },
    };
  }

  let sessionPatch: NonNullable<StageResult["sessionPatch"]> | undefined;
  const schemaInsights = {
    category: session.schema.category,
    class_name: session.schema.class_name,
    classification_confidence: session.schema.classification_confidence,
    required_fields: session.schema.required_fields,
    optional_fields: session.schema.optional_fields,
    layout_recommendation: session.schema.layout_recommendation,
    metadata_structure: session.schema.metadata_structure,
    content_intelligence: session.schema.content_intelligence,
  };

  //FILE UPLOAD HANDLING

  if (ctx.file && !session.excelData) {
    const ext = ctx.file.originalname.split(".").pop()?.toLowerCase();

    if (!ext || !["xlsx", "csv"].includes(ext)) {
      safeDeleteFile(ctx.file.path);
      return {
        nextStage: "mapping_review",
        requiresInput: true,
        response: {
          stage: "mapping_review",
          message: "Unsupported file format. Please upload .xlsx or .csv.",
          required_action: { type: "upload_file" },
        },
      };
    }

    let rows: Record<string, any>[];

    try {
      rows = await parseFile(ctx.file.path, ext);
    } catch {
      safeDeleteFile(ctx.file.path);
      return {
        nextStage: "mapping_review",
        requiresInput: true,
        response: {
          stage: "mapping_review",
          message: "Failed to parse file. Please check file format.",
          required_action: { type: "upload_file" },
        },
      };
    }

    safeDeleteFile(ctx.file.path);

    if (!rows.length) {
      return {
        nextStage: "mapping_review",
        requiresInput: true,
        response: {
          stage: "mapping_review",
          message: "Uploaded file contains no valid rows.",
          required_action: { type: "upload_file" },
        },
      };
    }

    const { proposedMapping, mappingConfidence, missingFields } = mapFields(
      rows,
      session.schema.required_fields,
      session.schema.optional_fields,
    );

    const strength = calculateStrength(
      {
        ...session,
        excelData: rows,
        mappedFields: proposedMapping,
        missingFields,
      },
      "mapping",
    );

    sessionPatch = {
      excelData: rows,
      mappedFields: proposedMapping,
      mappingConfidence,
      missingFields,
      strength,
    };
  }

  //MERGE SESSION WITH ANY NEW PATCH BEFORE NEXT LOGIC

  const workingSession = {
    ...session,
    ...(sessionPatch || {}),
  };

  let missingFields: string[] = Array.isArray(workingSession.missingFields)
    ? workingSession.missingFields.filter(
        (f: unknown): f is string => typeof f === "string",
      )
    : [];
  let resolvedByWallet: string[] = [];
  let mappingConfidence = { ...(workingSession.mappingConfidence || {}) };

  const walletAddress = ctx.walletAddress || workingSession.wallet_address;
  const signerFields = ["issuer_signature", "authorized_signatory"];
  const signerMissing = missingFields.filter((field) =>
    signerFields.includes(field),
  );

  if (walletAddress && signerMissing.length > 0) {
    const updatedMappedFields = { ...(workingSession.mappedFields || {}) };
    const resolvedFields = { ...(workingSession.resolvedFields || {}) };

    for (const field of signerMissing) {
      updatedMappedFields[field] = "__GLOBAL__";
      mappingConfidence[field] = 100;
      resolvedFields[field] = {
        mode: "global",
        value: walletAddress,
      };
    }

    missingFields = missingFields.filter((field) => !signerMissing.includes(field));
    resolvedByWallet = signerMissing;
    sessionPatch = {
      ...sessionPatch,
      mappedFields: updatedMappedFields,
      mappingConfidence,
      resolvedFields,
      missingFields,
    };
  }

  const effectiveSession = {
    ...workingSession,
    ...(sessionPatch || {}),
  };
  const responseMappingConfidence = effectiveSession.mappingConfidence || {};

  const hasConfirmationSignal =
    !!ctx.message && /confirm|proceed|yes/i.test(ctx.message);
  const asksForMissingFields =
    !!ctx.message &&
    /(what|which|show|list).*(missing|required).*(field|column)|missing fields?/i.test(
      ctx.message,
    );
  const asksForResolutionHelp =
    !!ctx.message &&
    /(help|how|example|format|resolve|fix).*(missing|required).*(field|column)|how.*(proceed|continue)/i.test(
      ctx.message,
    );


  //MISSING FIELD RESOLUTION CYCLE                       

  if (missingFields.length > 0) {
    if (asksForMissingFields || asksForResolutionHelp) {
      return {
        nextStage: "mapping_review",
        requiresInput: true,
        sessionPatch,
        response: {
          stage: "mapping_review",
          message: `Missing required fields: ${missingFields.join(
            ", ",
          )}. Tell me naturally (for example: "${missingFields[0]} is ...") or upload a corrected file. Then say "confirm".${
            resolvedByWallet.length
              ? ` I auto-filled ${resolvedByWallet.join(", ")} from your wallet.`
              : ""
          }`,
          detected_columns: effectiveSession.excelData
            ? Object.keys(effectiveSession.excelData[0] || {})
            : [],
          proposed_mapping: effectiveSession.mappedFields,
          mapping_confidence: responseMappingConfidence,
          missing_required_fields: missingFields,
          strength: effectiveSession.strength,
          ...schemaInsights,
          required_action: { type: "confirm_mapping" },
        },
      };
    }

    if (!ctx.message) {
      return {
        nextStage: "mapping_review",
        requiresInput: true,
        sessionPatch,
        response: {
          stage: "mapping_review",
          message: `Missing required fields: ${missingFields.join(", ")}`,
          detected_columns: effectiveSession.excelData
            ? Object.keys(effectiveSession.excelData[0] || {})
            : [],
          proposed_mapping: effectiveSession.mappedFields,
          mapping_confidence: responseMappingConfidence,
          missing_required_fields: missingFields,
          strength: effectiveSession.strength,
          ...schemaInsights,
          required_action: { type: "confirm_mapping" },
        },
      };
    }

    const { interpretMappingMessage } = await import(
      "../../services/mappingInterpreter.service"
    );

    const interpretation = await interpretMappingMessage(ctx.message, missingFields);

    const globalValues =
      interpretation?.global_values ?? {};

    const updatedMappedFields = { ...(effectiveSession.mappedFields || {}) };
    const resolvedFields = { ...(effectiveSession.resolvedFields || {}) };
    const updatedMappingConfidence = { ...(effectiveSession.mappingConfidence || {}) };

    const resolvedNow: string[] = [];

    for (const field of missingFields) {
      const rawValue = globalValues[field];
      if (typeof rawValue === "string" && rawValue.trim()) {
        updatedMappedFields[field] = "__GLOBAL__";
        updatedMappingConfidence[field] = 100;
        resolvedFields[field] = {
          mode: "global",
          value: rawValue.trim(),
        };
        resolvedNow.push(field);
      }
    }

    if (resolvedNow.length > 0) {
      const nextMissingFields = missingFields.filter(
        (f) => !resolvedNow.includes(f),
      );

      const patch: NonNullable<StageResult["sessionPatch"]> = {
        ...sessionPatch,
        mappedFields: updatedMappedFields,
        mappingConfidence: updatedMappingConfidence,
        resolvedFields,
        missingFields: nextMissingFields,
      };

      if (nextMissingFields.length === 0 && hasConfirmationSignal) {
        patch.mappingConfirmed = true;
      }

      patch.strength = calculateStrength(
        { ...effectiveSession, ...patch },
        "mapping",
      );

      return {
        nextStage: "mapping_review",
        requiresInput: false,
        sessionPatch: patch,
        response: {
          stage: "mapping_review",
          message:
            nextMissingFields.length === 0
              ? "Missing fields resolved."
              : `Resolved: ${resolvedNow.join(
                  ", ",
                )}. Still missing: ${nextMissingFields.join(", ")}`,
          detected_columns: effectiveSession.excelData
            ? Object.keys(effectiveSession.excelData[0] || {})
            : [],
          proposed_mapping: updatedMappedFields,
          mapping_confidence: updatedMappingConfidence,
          missing_required_fields: nextMissingFields,
          strength: patch.strength,
          ...schemaInsights,
          required_action: {
            type:
              nextMissingFields.length === 0 && patch.mappingConfirmed
                ? "create_certificates"
                : "confirm_mapping",
          },
        },
      };
    }

    return {
      nextStage: "mapping_review",
      requiresInput: true,
      sessionPatch,
      response: {
        stage: "mapping_review",
        message: `I could not extract values for missing fields (${missingFields.join(
          ", ",
        )}). Tell me naturally (for example, "${missingFields[0]} is ..."), and I will map it. You can also upload a corrected file.`,
        detected_columns: effectiveSession.excelData
          ? Object.keys(effectiveSession.excelData[0] || {})
          : [],
        proposed_mapping: effectiveSession.mappedFields,
        mapping_confidence: responseMappingConfidence,
        missing_required_fields: missingFields,
        strength: effectiveSession.strength,
        ...schemaInsights,
        required_action: { type: "confirm_mapping" },
      },
    };
  }


  //CONFIRMATION LOGIC

  if (!effectiveSession.mappingConfirmed && (hasConfirmationSignal || ctx.autoCreate)) {
    const patch = {
      ...sessionPatch,
      mappingConfirmed: true,
    };

    patch.strength = calculateStrength(
      { ...effectiveSession, ...patch },
      "confirmation",
    );

    return {
      nextStage: "mapping_review",
      requiresInput: false,
      sessionPatch: patch,
      response: {
        stage: "mapping_review",
        message: "Mapping confirmed.",
        strength: patch.strength,
        ...schemaInsights,
        required_action: { type: "create_certificates" },
      },
    };
  }

  return {
    nextStage: "mapping_review",
    requiresInput: true,
    sessionPatch,
    response: {
      stage: "mapping_review",
      message: "Please confirm mapping before proceeding.",
      detected_columns: effectiveSession.excelData
        ? Object.keys(effectiveSession.excelData[0] || {})
        : [],
      proposed_mapping: effectiveSession.mappedFields,
      mapping_confidence: responseMappingConfidence,
      missing_required_fields: [],
      strength: effectiveSession.strength,
      ...schemaInsights,
      required_action: { type: "confirm_mapping" },
    },
  };
}

//HELPERS

function safeDeleteFile(filePath: string): void {
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (error) {
    console.error(`Failed to delete file ${filePath}:`, error);
  }
}
