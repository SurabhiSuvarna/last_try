import { Stage } from "../state/session";
import { StageContext, StageResult } from "./stage.types";

import { initStage } from "../orchestrator/stages/init.stage";
import { issuerStage } from "../orchestrator/stages/issuer.stage";
import { intentStage } from "../orchestrator/stages/intent.stage";
import { uploadStage } from "../orchestrator/stages/upload.stage";
import { mappingStage } from "../orchestrator/stages/mapping.stage";
import { confirmationStage } from "../orchestrator/stages/confirmation.stage";
import { resolutionStage } from "../orchestrator/stages/resolution.stage";
import { creationStage } from "../orchestrator/stages/creation.stage";

export const STAGE_REGISTRY: Record<
  Stage,
  (ctx: StageContext) => Promise<StageResult>
> = {
  init: initStage,
  awaiting_issuer_identity: issuerStage,
  awaiting_intent: intentStage,
  intent_classified: uploadStage,
  mapping_review: mappingStage,
  ready_for_creation: creationStage,
  completed: async () => ({
    nextStage: "completed",
    response: {
      stage: "completed",
      message: "Certificate creation completed. Start a new session.",
      required_action: { type: "restart" }
    }
  })
};