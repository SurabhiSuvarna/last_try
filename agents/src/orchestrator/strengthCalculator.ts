import { CreationSession } from "../state/session";

interface Strength {
  intent: number;
  structure: number;
  data: number;
  integrity: number;
  overall: number;
}

const WEIGHTS = {
  intent: 0.25,
  structure: 0.35,
  data: 0.2,
  integrity: 0.2,
};

function calculateOverall(
  intent: number,
  structure: number,
  data: number,
  integrity: number,
): number {
  return (
    intent * WEIGHTS.intent +
    structure * WEIGHTS.structure +
    data * WEIGHTS.data +
    integrity * WEIGHTS.integrity
  );
}

/* -------------------------------------------------------------------------- */
/*                        🔥 ADD THIS HELPER FUNCTION                         */
/* -------------------------------------------------------------------------- */

function deriveDataScore(session: CreationSession): number {
  if (!session.excelData || session.excelData.length === 0) {
    return 0;
  }

  if (!session.schema) {
    return 0;
  }

  const required = session.schema.required_fields || [];
  const mapped = session.mappedFields || {};
  const resolved = session.resolvedFields || {};
  const missing = session.missingFields || [];

  if (missing.length > 0) {
    return 0;
  }

  for (const field of required) {
    const isColumnMapped =
      typeof mapped[field] === "string" &&
      mapped[field] !== "__GLOBAL__";

    const isGloballyResolved =
      mapped[field] === "__GLOBAL__" &&
      resolved[field]?.value !== undefined &&
      resolved[field]?.value !== null;

    if (!isColumnMapped && !isGloballyResolved) {
      return 0;
    }
  }

  if (!session.mappingConfirmed) {
    return 70;
  }

  return 100;
}

export function calculateStrength(
  session: CreationSession,
  stage: "intent" | "upload" | "mapping" | "confirmation" | "creation",
): Strength {
  const existing = session.strength || {
    intent: 0,
    structure: 0,
    data: 0,
    integrity: 0,
    overall: 0,
  };

  let intent = existing.intent;
  let structure = existing.structure;
  let data = existing.data;
  let integrity = existing.integrity;

  /* -------------------------------------------------------------------------- */
  /*                             STRUCTURE SCORE                                */
  /* -------------------------------------------------------------------------- */

  if (stage === "upload" || stage === "mapping" || stage === "confirmation" || stage === "creation") {
    const missingCount = session.missingFields?.length || 0;

    structure =
      missingCount === 0
        ? 100
        : Math.max(0, 100 - missingCount * 20);
  }

  /* -------------------------------------------------------------------------- */
  /*                                DATA SCORE                                  */
  /* -------------------------------------------------------------------------- */

  data = deriveDataScore(session);

  /* -------------------------------------------------------------------------- */
  /*                              INTEGRITY SCORE                               */
  /* -------------------------------------------------------------------------- */

  if (stage === "creation") {
    integrity = existing.integrity;
  }

  return {
    intent,
    structure,
    data,
    integrity,
    overall: calculateOverall(intent, structure, data, integrity),
  };
}

/**
 * Calculate integrity score based on valid/invalid certificate counts
 */
export function calculateIntegrityScore(
  validCount: number,
  totalCount: number,
): number {
  if (totalCount === 0) return 0;
  return Math.round((validCount / totalCount) * 100);
}
