"use strict";

const { SUPPORTED_SCHEMA_VERSIONS, VALID_LEGAL_BASIS } = require("../kafka/client");

/**
 * Validates an unwrapped envelope + payload from Kafka.
 * Returns { valid: true } or { valid: false, reason, dlqTopic }
 *
 * ORDER MATTERS — checks run from cheapest to most specific:
 *   1. Schema version (route to dlq.schema_unsupported)
 *   2. Quarantine flag (route to dlq.quarantine_violations)
 *   3. Erasure requested (block immediately)
 *   4. legal_basis enum (reject malformed records)
 *   5. Rectification pending (quarantine until corrected)
 */
function validateRecord(envelope, payload) {
  // 1. Schema version check
  if (!SUPPORTED_SCHEMA_VERSIONS.includes(envelope.schema_version)) {
    return {
      valid: false,
      reason: `Unsupported schema version: ${envelope.schema_version}`,
      dlqTopic: "dlq.schema_unsupported",
    };
  }

  // 2. Quarantine flag — hard block, never process downstream
  if (payload.quality_flags?.quarantined === true) {
    return {
      valid: false,
      reason: `Record quarantined: confidence=${payload.confidence_score}`,
      dlqTopic: "dlq.quarantine_violations",
    };
  }

  // 3. Right to Erasure — GDPR hard stop
  if (payload.data_governance?.erasure_requested === true) {
    return {
      valid: false,
      reason: "Erasure requested — GDPR block",
      dlqTopic: "dlq.phase2.ingest_failures",
      escalate: true, // flag for data officer
    };
  }

  // 4. legal_basis must be a known enum value (v0.2 requirement)
  const legalBasis = payload.data_governance?.legal_basis;
  if (!VALID_LEGAL_BASIS.includes(legalBasis)) {
    return {
      valid: false,
      reason: `Invalid legal_basis: "${legalBasis}". Must be one of: ${VALID_LEGAL_BASIS.join(", ")}`,
      dlqTopic: "dlq.phase2.ingest_failures",
    };
  }

  // 5. Rectification pending — quarantine until corrected
  if (payload.data_governance?.rectification_pending === true) {
    return {
      valid: false,
      reason: "Rectification pending — record under correction, block processing",
      dlqTopic: "dlq.phase2.ingest_failures",
    };
  }

  return { valid: true };
}

/**
 * Determine confidence tier from score.
 * Maps to v0.2 threshold table.
 */
function getConfidenceTier(score) {
  if (score >= 0.85) return "HIGH";
  if (score >= 0.60) return "MEDIUM";
  if (score >= 0.40) return "LOW";
  return "BLOCKED"; // should have been caught by quarantine check
}

module.exports = { validateRecord, getConfidenceTier };
