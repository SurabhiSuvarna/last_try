import { CreationSession } from "../state/session";
import { Stage } from "../state/session";

export interface GateDecision {
  finalStage: Stage;
  reason?: string;
}

const THRESHOLDS = {
  intent: 60,
  structure: 70,
  overallCompletion: 65
};

export function applyConfidenceGate(
  session: CreationSession,
  requestedNextStage: Stage
): GateDecision {

  const strength = session.strength;

  if (!strength) {
    return { finalStage: requestedNextStage };
  }

  // Intent clarity enforcement
  if (
    requestedNextStage === "intent_classified" &&
    strength.intent < THRESHOLDS.intent
  ) {
    return {
      finalStage: "awaiting_intent",
      reason: "Intent confidence below threshold"
    };
  }

  // Structure completeness enforcement
  if (
    requestedNextStage === "ready_for_creation" &&
    strength.structure < THRESHOLDS.structure
  ) {
    return {
      finalStage: "mapping_review",
      reason: "Structure confidence insufficient"
    };
  }

  // Completion gating
  if (
    requestedNextStage === "completed" &&
    strength.overall < THRESHOLDS.overallCompletion
  ) {
    return {
      finalStage: "ready_for_creation",
      reason: "Overall strength insufficient for completion"
    };
  }

  return { finalStage: requestedNextStage };
}