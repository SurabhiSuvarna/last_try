import { LogicalStep } from "./requirements"
import { Stage } from "../state/session"

export function mapRequirementToStage(step: LogicalStep): Stage {
  switch (step) {
    case "resolve_issuer":
      return "awaiting_issuer_identity"

    case "resolve_intent":
      return "awaiting_intent"

    case "resolve_upload":
      return "intent_classified"

    case "resolve_missing_fields":
      return "mapping_review"

    case "resolve_confirmation":
      return "mapping_review"

    case "resolve_creation":
      return "ready_for_creation"

    case "completed":
      return "completed"
  }
}
