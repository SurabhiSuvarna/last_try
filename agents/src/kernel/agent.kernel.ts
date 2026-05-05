import { deriveNextRequirement } from "./completeness.resolver"
import { mapRequirementToStage } from "./requirement.mapper"
import { explicitConfirmIntent, explicitCreateIntent } from "./intent.policy"
import { STAGE_REGISTRY } from "../execution/stage.registry"
import { applyConfidenceGate } from "./confidence.gate"
import { assertValidTransition } from "./transition.engine"
import { buildContext } from "../orchestrator/context"
import { persistSession } from "../state/sesssion.store"
import { CreationSession, Stage } from "../state/session"
import { CreationRequest } from "../types/request"
import { OrchestrationResult } from "../orchestrator/types"

const MAX_AUTO_STEPS = 10
const STAGE_ORDER: Stage[] = [
  "init",
  "awaiting_issuer_identity",
  "awaiting_intent",
  "intent_classified",
  "mapping_review",
  "ready_for_creation",
  "completed"
]

function isStage(value: unknown): value is Stage {
  return typeof value === "string" && STAGE_ORDER.includes(value as Stage)
}

function buildSchemaInsights(session: CreationSession) {
  if (!session.schema) return {};

  return {
    category: session.schema.category,
    class_name: session.schema.class_name,
    classification_confidence: session.schema.classification_confidence,
    required_fields: session.schema.required_fields,
    optional_fields: session.schema.optional_fields,
    layout_recommendation: session.schema.layout_recommendation,
    metadata_structure: session.schema.metadata_structure,
    content_intelligence: session.schema.content_intelligence,
  };
}

export async function runAgentKernel(req: CreationRequest) {

  const ctx = buildContext(req)
  let session = ctx.session

  if (!isStage(session.stage)) {
    session.stage = "init"
  }

  let stepCount = 0
  let lastResponse: OrchestrationResult | null = null
  let lastExecutedStage: Stage | null = null
  let lastStageAppliedPatch = false

  while (stepCount < MAX_AUTO_STEPS) {

    const requirement = deriveNextRequirement(session)

    if (requirement === "completed") break

    if (requirement === "resolve_confirmation") {
      if (!explicitConfirmIntent(ctx.message)) {
        lastResponse = {
          stage: "ready_for_creation",
          message: "Please confirm mapping before proceeding.",
          strength: session.strength,
          proposed_mapping: session.mappedFields || {},
          mapping_confidence: session.mappingConfidence || {},
          missing_required_fields: session.missingFields || [],
          ...buildSchemaInsights(session),
          required_action: { type: "confirm_mapping" }
        }
        break
      }
    }

    if (requirement === "resolve_creation") {
      if (!explicitCreateIntent(ctx.message)) {
        lastResponse = {
          stage: "ready_for_creation",
          message: "Say 'create' to generate certificates.",
          strength: session.strength,
          proposed_mapping: session.mappedFields || {},
          mapping_confidence: session.mappingConfidence || {},
          missing_required_fields: session.missingFields || [],
          ...buildSchemaInsights(session),
          required_action: { type: "create_certificates" }
        }
        break
      }
    }

    const stageToExecute = mapRequirementToStage(requirement)

    const stageFn = STAGE_REGISTRY[stageToExecute]

    const result = await stageFn({
      ...ctx,
      session
    })

    if (!isStage(session.stage)) {
      throw new Error(`Invalid session.stage before transition: ${String(session.stage)}`)
    }
    const previousStage = session.stage

    if (!isStage(result.nextStage)) {
      throw new Error(`Invalid StageResult.nextStage: ${String(result.nextStage)}`)
    }

    const rawPatch = (result.sessionPatch ?? {}) as Partial<CreationSession> & {
      stage?: unknown
    }
    if (Object.prototype.hasOwnProperty.call(rawPatch, "stage")) {
      throw new Error("Invalid sessionPatch: stage must be set only via nextStage")
    }

    assertValidTransition(previousStage, result.nextStage)

    const hasSessionPatch = Object.keys(rawPatch).length > 0
    if (
      stageToExecute === lastExecutedStage &&
      !lastStageAppliedPatch &&
      !hasSessionPatch
    ) {
      lastResponse = result.response
      break
    }

    session = {
      ...session,
      ...rawPatch
    }
    session.stage = result.nextStage

    lastExecutedStage = stageToExecute
    lastStageAppliedPatch = hasSessionPatch

    const gateDecision = applyConfidenceGate(session, result.nextStage)
    if (!isStage(gateDecision.finalStage)) {
      throw new Error(`Invalid confidence gate stage: ${String(gateDecision.finalStage)}`)
    }
    session.stage = gateDecision.finalStage

    lastResponse = result.response

    if (result.requiresInput) break

    stepCount++

    console.log("Transition attempt:", previousStage, "→", result.nextStage);
  }

  persistSession(req, session)

  if (!lastResponse) {
    return {
      stage: session.stage,
      message:
        "No actionable response was generated for this step. Please continue with issuer type, intent, or mapping details.",
      required_action: { type: "provide_input" },
    }
  }

  return lastResponse
}
