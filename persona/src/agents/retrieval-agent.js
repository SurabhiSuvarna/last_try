"use strict";

/**
 * Agent 1 — Retrieval Agent
 *
 * Responsibilities:
 *   - Enforce all guard clauses before any processing
 *   - Validate and extract graph context from the incoming Kafka message
 *   - Return a clean context package for Agent 2
 *
 * Guard clause order (fail-fast, cheapest first):
 *   1. erasure_requested → hard GDPR block
 *   2. quarantined       → confidence too low, block
 *   3. needs_review      → flag but allow retrieval (HITL gate fires later in report-schema)
 */

class QuarantineError extends Error {
  constructor(msg) { super(msg); this.name = "QuarantineError"; }
}

class ErasureError extends Error {
  constructor(msg) { super(msg); this.name = "ErasureError"; }
}

/**
 * Execute the retrieval agent.
 *
 * @param {object} graphContextPayload  - the raw Kafka message payload from identity.graph_context
 * @param {string} reportType           - "career" | "security" | "full"
 * @returns {object}                    - validated graph context package
 * @throws {ErasureError|QuarantineError}
 */
async function runRetrievalAgent(graphContextPayload, reportType = "full") {
  const ctx = graphContextPayload;

  // Guard 1 — Right to Erasure: GDPR hard stop
  if (ctx.erasure_requested === true) {
    throw new ErasureError(
      `[retrieval-agent] Blocked — erasure_requested=true for entity ${ctx.entity_id}`
    );
  }

  // Guard 2 — Quarantined record: should not have reached Phase 3, but defend in depth
  if (ctx.quarantined === true) {
    throw new QuarantineError(
      `[retrieval-agent] Blocked — record quarantined for entity ${ctx.entity_id}`
    );
  }

  // Guard 3 — needs_review: log warning, allow retrieval, HITL gate will block delivery
  if (ctx.needs_review === true) {
    console.warn(
      `[retrieval-agent] ⚠️  needs_review=true for ${ctx.entity_id} — HITL gate will block report delivery`
    );
  }

  // Filter career timeline to report type scope
  const careerTimeline = filterByReportType(ctx.career_timeline || [], reportType);
  const skills         = filterByReportType(ctx.skills         || [], reportType);
  const education      = filterByReportType(ctx.education      || [], reportType);

  const contextPackage = {
    entity_id:             ctx.entity_id,
    graph_snapshot_at:     ctx.graph_snapshot_at,
    report_type:           reportType,
    career_timeline:       careerTimeline,
    skills:                skills,
    education:             education,
    research_domains:      ctx.research_domains      || [],
    co_author_count:       ctx.co_author_count        || 0,
    conflict_flags_present: ctx.conflict_flags_present || false,
    needs_review:          ctx.needs_review            || false,
    erasure_requested:     ctx.erasure_requested       || false,
  };

  console.log(
    `[retrieval-agent] Context package ready for ${ctx.entity_id}` +
    ` — ${careerTimeline.length} employers, ${skills.length} skills, ${education.length} education records`
  );

  return contextPackage;
}

/**
 * For "career" reports: exclude low-confidence records from context to reduce noise.
 * For "full" reports: include everything.
 */
function filterByReportType(items, reportType) {
  if (reportType === "career") {
    return items.filter((item) => (item.confidence ?? 1) >= 0.60);
  }
  return items; // "full" and "security" — include all, let reasoning agent flag low-confidence
}

module.exports = { runRetrievalAgent, QuarantineError, ErasureError };