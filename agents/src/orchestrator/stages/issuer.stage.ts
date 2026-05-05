import { OrchestrationContext } from "../types";
import { StageResult } from "../../execution/stage.types";

export async function issuerStage(
  ctx: OrchestrationContext,
): Promise<StageResult> {
  if (!ctx.message) {
    return {
      nextStage: "awaiting_issuer_identity",
      response: {
        stage: "awaiting_issuer_identity",
        message: "Organization type is required.",
        required_action: {
          type: "provide_issuer_identity",
        },
      },
    };
  }

  const sessionPatch = {
    issuer_type: ctx.message,
  };

  return {
    nextStage: "awaiting_intent",
    sessionPatch,
    response: {
      stage: "awaiting_intent",
      message: `Issuer recorded as "${ctx.message}". What certificate would you like to issue?`,
      required_action: {
        type: "provide_intent_description",
      },
    },
  };
}
