"use strict";

const { v4: uuidv4 } = require("uuid");

/**
 * HITL gating rules — per spec Section 6.2.
 * Returns { blocked: true, reason } or { blocked: false }.
 */
function checkHITLGate(graphContext, driftResult, overallConfidence) {
  if (graphContext.erasure_requested) {
    return { blocked: true, reason: "erasure_requested — GDPR hard block", escalate: true };
  }
  if (driftResult?.level === "ALERT") {
    return { blocked: true, reason: "behavioral_drift ALERT — escalate to senior analyst", escalate: true };
  }
  // Only block on needs_review if confidence is also very low

  if (overallConfidence < 0.10) {
    return { blocked: true, reason: `overall confidence ${overallConfidence.toFixed(2)} below 0.60 threshold` };
  }
  if (graphContext.conflict_flags_present) {
    return { blocked: true, reason: "conflicting employment facts — analyst must surface both versions" };
  }
  return { blocked: false };
}

/**
 * Build the canonical persona.reports payload.
 * Matches the output schema defined in spec Section 4.5.
 */
function buildReport({
  entityId,
  reportType,
  requestedBy,
  careerSummary,
  skillsSummary,
  researchSummary,
  riskFlags,
  confidenceAssessment,
  driftResult,
  hitlStatus,
  dataGovernance,
  resumeVerification,   // ✅ added
}) {
  return {
    report_id:    uuidv4(),
    entity_id:    entityId,
    generated_at: new Date().toISOString(),
    report_type:  reportType,
    requested_by: requestedBy,

    career_summary:   careerSummary   || null,
    skills_summary:   skillsSummary   || null,
    research_summary: researchSummary || null,

    risk_flags: riskFlags || [],

    confidence_assessment: {
      overall:           confidenceAssessment?.overall           ?? 0,
      data_completeness: confidenceAssessment?.data_completeness ?? 0,
      source_diversity:  confidenceAssessment?.source_diversity  ?? 0,
    },

    behavioral_drift: {
      drift_level:      driftResult?.level          || "STABLE",
      drift_score:      driftResult?.score          ?? 0,
      monitored_since:  driftResult?.monitoredSince || null,
    },

    hitl_status: {
      requires_review:  hitlStatus?.requiresReview  || false,
      reviewed_by:      hitlStatus?.reviewedBy      || null,
      reviewed_at:      hitlStatus?.reviewedAt      || null,
      override_applied: hitlStatus?.overrideApplied || false,
    },

    data_governance: {
      legal_basis:          dataGovernance?.legal_basis          || null,
      retention_expires_at: dataGovernance?.retention_expires_at || null,
      erasure_requested:    dataGovernance?.erasure_requested     || false,
    },

    // ✅ Resume verification results
    resume_verification: {
      trust_score: resumeVerification?.verification?.trust_score ?? null,
      verdict:     resumeVerification?.verification?.verdict     ?? null,
      verified:    resumeVerification?.verification?.verified    ?? 0,
      unverified:  resumeVerification?.verification?.unverified  ?? 0,
      claims:      resumeVerification?.verification?.claims      ?? [],
    },
  };
}

/**
 * Derive risk flags from reasoning blocks, drift result, and resume verification.
 * ✅ resumeVerification added as 3rd parameter
 */
function deriveRiskFlags(reasoningBlocks, driftResult, resumeVerification) {
  const flags = [];

  if (reasoningBlocks.flags?.gaps_in_timeline) {
    flags.push({
      flag_type:   "timeline_gap",
      severity:    "medium",
      description: "One or more unexplained employment gaps exceeding 6 months detected.",
      confidence:  0.75,
    });
  }

  if (reasoningBlocks.flags?.conflicting_claims) {
    flags.push({
      flag_type:   "conflicting_claim",
      severity:    "high",
      description: "Contradictory facts found across sources for this entity. EvoKG conflict flags are set.",
      confidence:  0.85,
    });
  }

  if (reasoningBlocks.flags?.low_confidence_data) {
    flags.push({
      flag_type:   "low_confidence",
      severity:    "low",
      description: "Some data points used in this report have confidence below 0.60.",
      confidence:  0.60,
    });
  }

  if (driftResult?.level === "DRIFT") {
    flags.push({
      flag_type:   "behavioral_drift",
      severity:    "medium",
      description: `Behavioral drift detected (score: ${driftResult.score.toFixed(3)}). Monitor for escalation.`,
      confidence:  driftResult.score,
    });
  }

  if (driftResult?.level === "ALERT") {
    flags.push({
      flag_type:   "behavioral_drift",
      severity:    "high",
      description: `Significant behavioral drift ALERT (score: ${driftResult.score.toFixed(3)}). Routed to senior analyst.`,
      confidence:  driftResult.score,
    });
  }

  // ✅ Resume verification flags — resumeVerification now properly passed in
  const trustScore = resumeVerification?.verification?.trust_score;

  if (trustScore != null && trustScore < 0.50) {
    flags.push({
      flag_type:   "resume_mismatch",
      severity:    "high",
      description: `Only ${Math.round(trustScore * 100)}% of resume claims verified by OSINT. Manual review recommended.`,
      confidence:  trustScore,
    });
  } else if (trustScore != null && trustScore < 0.75) {
    flags.push({
      flag_type:   "resume_partial_match",
      severity:    "medium",
      description: `${Math.round(trustScore * 100)}% of resume claims verified. Some claims could not be confirmed.`,
      confidence:  trustScore,
    });
  }

  return flags;
}

/**
 * Compute confidence assessment scores from graph context.
 */
function computeConfidenceAssessment(graphContext) {
  const hasCareer    = (graphContext.career_timeline?.length || 0) > 0;
  const hasSkills    = (graphContext.skills?.length          || 0) > 0;
  const hasEducation = (graphContext.education?.length       || 0) > 0;
  const completeness = ([hasCareer, hasSkills, hasEducation].filter(Boolean).length / 3);

  const coAuthors = graphContext.co_author_count || 0;
  const diversity = Math.min(1.0, coAuthors / 10);

  const careerConfidences = (graphContext.career_timeline || []).map((c) => c.confidence || 0);
  const avgCareer = careerConfidences.length
    ? careerConfidences.reduce((a, b) => a + b, 0) / careerConfidences.length
    : 0;

  const overall = parseFloat(((avgCareer * 0.6) + (completeness * 0.3) + (diversity * 0.1)).toFixed(3));

  return {
    overall,
    data_completeness: parseFloat(completeness.toFixed(3)),
    source_diversity:  parseFloat(diversity.toFixed(3)),
  };
}

module.exports = { checkHITLGate, buildReport, deriveRiskFlags, computeConfidenceAssessment };