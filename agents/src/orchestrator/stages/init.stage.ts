import { OrchestrationContext } from "../types";
import { StageResult } from "../../execution/stage.types";

export async function initStage(
  ctx: OrchestrationContext,
): Promise<StageResult> {
  return {
    nextStage: "awaiting_issuer_identity",
    response: {
      stage: "awaiting_issuer_identity",
      message:
        "Please describe your organization type (e.g., university, company, training platform).",
      required_action: {
        type: "provide_issuer_identity",
      },
    },
  };
}
