import { OrchestrationContext } from "../types";
import { StageResult } from "../../execution/stage.types";

export async function resolutionStage(
  ctx: OrchestrationContext,
): Promise<StageResult> {
  const session = ctx.session;

  if (!session?.schema) {
    return {
      nextStage: "init",
      response: {
        stage: "init",
        message: "Session invalid. Please restart.",
        required_action: { type: "provide_issuer_identity" },
      },
    };
  }

  // Per-row resolution not yet implemented
  // For now, redirect back to confirmation stage
  return {
    nextStage: "ready_for_creation",
    response: {
      stage: "ready_for_creation",
      message:
        "Per-row resolution requires additional data. Please provide global values or upload corrected file.",
      strength: session.strength,
      required_action: { type: "confirm_mapping" },
    },
  };
}
