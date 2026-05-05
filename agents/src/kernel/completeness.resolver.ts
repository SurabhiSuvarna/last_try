import { CreationSession } from "../state/session"
import { LogicalStep } from "./requirements"

export function deriveNextRequirement(
  session: CreationSession
): LogicalStep {
  const hasMissingFields = !!(session.missingFields && session.missingFields.length > 0)
  const isMappingConfirmed = !!session.mappingConfirmed

  if (!session.issuer_type)
    return "resolve_issuer"

  if (!session.schema)
    return "resolve_intent"

  if (!session.excelData)
    return "resolve_upload"

  if (hasMissingFields)
    return "resolve_missing_fields"

  // No missing fields remain: move to explicit confirmation
  if (!isMappingConfirmed)
    return "resolve_confirmation"

  // Confirmation captured: advance to creation gate
  if (!session.generatedCertificates)
    return "resolve_creation"

  return "completed"
}
