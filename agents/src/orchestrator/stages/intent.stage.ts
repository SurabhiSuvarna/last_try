import { OrchestrationContext, OrchestrationResult } from "../types";
import { generateSchema } from "../../services/schemaGenerator";
import { StageResult } from "../../execution/stage.types";

export async function intentStage(
  ctx: OrchestrationContext,
): Promise<StageResult> {
  if (!ctx.message) {
    return {
      nextStage: "awaiting_intent",
      response: {
        stage: "awaiting_intent",
        message: "Please describe the certificate you would like to issue.",
        required_action: {
          type: "provide_intent_description",
        },
      },
    };
  }

  if (!ctx.session.issuer_type) {
    return {
      nextStage: "awaiting_issuer_identity",
      response: {
        stage: "awaiting_issuer_identity",
        message: "Issuer identity missing. Please provide organization type.",
        required_action: {
          type: "provide_issuer_identity",
        },
      },
    };
  }

  let schema;
  try {
    schema = await generateSchema(ctx.session.issuer_type, ctx.message);
  } catch (error: any) {
    return {
      nextStage: "awaiting_intent",
      response: {
        stage: "awaiting_intent",
        message: `Failed to classify intent: ${error.message}. Please rephrase.`,
        required_action: {
          type: "provide_intent_description",
        },
      },
    };
  }

  const sessionPatch = {
    intent_description: ctx.message,
    schema,
    category: schema.category,
    strength: {
      intent: schema.strength_score,
      structure: 0,
      data: 0,
      integrity: 0,
      overall: schema.strength_score * 0.25,
    },
  };

  if (wantsManualEntry(ctx.message)) {
    const required = Array.isArray(schema.required_fields)
      ? schema.required_fields
      : [];

    return {
      nextStage: "mapping_review",
      sessionPatch: {
        ...sessionPatch,
        excelData: [{}],
        missingFields: required,
        mappedFields: {},
        mappingConfidence: {},
        resolvedFields: {},
      },
      response: {
        stage: "mapping_review",
        message:
          `Manual entry mode enabled. Provide required fields one by one: ${required.join(", ")}. ` +
          `Example: "${required[0] || "field_name"} is ...".`,
        strength: sessionPatch.strength,
        category: schema.category,
        class_name: schema.class_name,
        classification_confidence: schema.classification_confidence,
        missing_required_fields: required,
        required_fields: schema.required_fields,
        optional_fields: schema.optional_fields,
        layout_recommendation: schema.layout_recommendation,
        metadata_structure: schema.metadata_structure,
        content_intelligence: schema.content_intelligence,
        required_action: {
          type: "confirm_mapping",
        },
      },
    };
  }

  return {
    nextStage: "intent_classified",
    sessionPatch,
    response: {
      stage: "intent_classified",
      message: `Classified as ${schema.class_name}. Required fields: ${schema.required_fields.join(", ")}. Please upload an Excel (.xlsx) or CSV file.`,
      strength: sessionPatch.strength,
      category: schema.category,
      class_name: schema.class_name,
      classification_confidence: schema.classification_confidence,
      required_fields: schema.required_fields,
      optional_fields: schema.optional_fields,
      layout_recommendation: schema.layout_recommendation,
      metadata_structure: schema.metadata_structure,
      content_intelligence: schema.content_intelligence,
      required_action: {
        type: "upload_file",
      },
    },
  };
}

function wantsManualEntry(message: string): boolean {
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
