import fs from "fs";
import { OrchestrationContext } from "../types";
import { parseFile } from "../../services/fileParser.service";
import { mapFields } from "../../services/mapping.service";
import { calculateStrength } from "../strengthCalculator";
import { StageResult } from "../../execution/stage.types";

export async function uploadStage(
  ctx: OrchestrationContext,
): Promise<StageResult> {
  const session = ctx.session;

  if (!session || !session.schema) {
    return {
      nextStage: "init",
      response: {
        stage: "init",
        message: "Session invalid. Please restart.",
        required_action: { type: "provide_issuer_identity" },
      },
    };
  }

  if (!ctx.file) {
    if (wantsManualEntry(ctx.message)) {
      const required = Array.isArray(session.schema.required_fields)
        ? session.schema.required_fields
        : [];

      return {
        nextStage: "mapping_review",
        sessionPatch: {
          excelData: session.excelData && session.excelData.length > 0 ? session.excelData : [{}],
          missingFields:
            Array.isArray(session.missingFields) && session.missingFields.length > 0
              ? session.missingFields
              : required,
          mappedFields: session.mappedFields || {},
          mappingConfidence: session.mappingConfidence || {},
          resolvedFields: session.resolvedFields || {},
        },
        response: {
          stage: "mapping_review",
          message:
            `Manual entry mode enabled. Provide required fields: ${required.join(", ")}. ` +
            `Example: "${required[0] || "field_name"} is ...".`,
          strength: session.strength,
          category: session.schema.category,
          class_name: session.schema.class_name,
          classification_confidence: session.schema.classification_confidence,
          missing_required_fields: required,
          required_fields: session.schema.required_fields,
          optional_fields: session.schema.optional_fields,
          layout_recommendation: session.schema.layout_recommendation,
          metadata_structure: session.schema.metadata_structure,
          content_intelligence: session.schema.content_intelligence,
          required_action: { type: "confirm_mapping" },
        },
      };
    }

    return {
      nextStage: "intent_classified",
      response: {
        stage: "intent_classified",
        message: "Please upload an Excel (.xlsx) or CSV file.",
        strength: session.strength,
        required_action: { type: "upload_file" },
      },
    };
  }

  const ext = ctx.file.originalname.split(".").pop()?.toLowerCase();

  if (!ext || !["xlsx", "csv"].includes(ext)) {
    safeDeleteFile(ctx.file.path);
    return {
      nextStage: "intent_classified",
      response: {
        stage: "intent_classified",
        message: "Unsupported file format. Please upload .xlsx or .csv.",
        required_action: { type: "upload_file" },
      },
    };
  }

  let rows: Record<string, any>[];
  try {
    rows = await parseFile(ctx.file.path, ext);
  } catch (error) {
    safeDeleteFile(ctx.file.path);
    return {
      nextStage: "intent_classified",
      response: {
        stage: "intent_classified",
        message: "Failed to parse file. Please check format.",
        required_action: { type: "upload_file" },
      },
    };
  }

  // Clean up file after successful parse
  safeDeleteFile(ctx.file.path);

  if (!rows || rows.length === 0) {
    return {
      nextStage: "intent_classified",
      response: {
        stage: "intent_classified",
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

  // Build updated session for strength calculation
  const updatedSession = {
    ...session,
    excelData: rows,
    mappedFields: proposedMapping,
    mappingConfidence,
    missingFields,
  };

  // Calculate strength
  const strength = calculateStrength(updatedSession, "upload");

  const sessionPatch = {
    excelData: rows,
    mappedFields: proposedMapping,
    mappingConfidence,
    missingFields,
    strength,
  };

  return {
    nextStage: "mapping_review",
    sessionPatch,
    response: {
      stage: "mapping_review",
      message:
        missingFields.length === 0
          ? "All required fields detected. Please confirm mapping."
          : `Missing required fields: ${missingFields.join(", ")}`,
      detected_columns: Object.keys(rows[0] || {}),
      proposed_mapping: proposedMapping,
      mapping_confidence: mappingConfidence,
      missing_required_fields: missingFields,
      strength,
      category: session.schema.category,
      class_name: session.schema.class_name,
      classification_confidence: session.schema.classification_confidence,
      required_fields: session.schema.required_fields,
      optional_fields: session.schema.optional_fields,
      layout_recommendation: session.schema.layout_recommendation,
      metadata_structure: session.schema.metadata_structure,
      content_intelligence: session.schema.content_intelligence,
      required_action: {
        type: "confirm_mapping",
      },
    },
  };
}

function wantsManualEntry(message?: string): boolean {
  if (!message) return false;
  const text = message.toLowerCase();
  const noFileSignal =
    /\b(no|dont|don't)\b.*\b(file|excel|xlsx|csv)\b/i.test(text) ||
    /\bwithout\b.*\b(file|excel|xlsx|csv)\b/i.test(text);
  const manualSignal =
    /\b(manual|manually|manula|individually|type|typed|enter|fill)\b.*\b(input|inputs|field|fields|value|values|form)?/i.test(
      text,
    );

  return (noFileSignal || manualSignal) && !/\bupload\b/i.test(text);
}

function safeDeleteFile(filePath: string): void {
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (error) {
    console.error(`Failed to delete file ${filePath}:`, error);
  }
}
