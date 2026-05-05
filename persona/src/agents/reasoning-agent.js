"use strict";

/**
 * Agent 2 — Reasoning Agent
 *
 * Transforms the raw graph context package into structured reasoning blocks.
 * This is pure deterministic logic — no LLM call here.
 * The reasoning blocks are the LLM prompt inputs for Agent 3.
 *
 * Outputs:
 *   career_narrative     — chronological prose summary of career
 *   skill_trajectory     — how skills evolved over time
 *   institution_graph    — org relationships as a readable list
 *   research_footprint   — academic identity summary
 *   flags                — detected anomalies
 */

const EMPLOYMENT_GAP_MONTHS = parseInt(process.env.EMPLOYMENT_GAP_MONTHS || "6", 10);

async function runReasoningAgent(contextPackage) {
  const career_narrative   = buildCareerNarrative(contextPackage);
  const skill_trajectory   = buildSkillTrajectory(contextPackage);
  const institution_graph  = buildInstitutionGraph(contextPackage);
  const research_footprint = buildResearchFootprint(contextPackage);
  const flags              = detectFlags(contextPackage);

  const reasoningBlocks = {
    career_narrative,
    skill_trajectory,
    institution_graph,
    research_footprint,
    flags,
  };

  console.log(
    `[reasoning-agent] Blocks ready for ${contextPackage.entity_id}` +
    ` — gaps=${flags.gaps_in_timeline}, conflicts=${flags.conflicting_claims}, low_conf=${flags.low_confidence_data}`
  );

  return reasoningBlocks;
}

// ── Narrative builders ─────────────────────────────────────────────────────────

function buildCareerNarrative(ctx) {
  const timeline = ctx.career_timeline || [];
  if (timeline.length === 0) return "No employment history recorded.";

  const lines = timeline.map((entry) => {
    const from       = entry.from  || "unknown start";
    const to         = entry.to    || "present";
    const role       = entry.role  || "unspecified role";
    const employer   = entry.employer || "unknown employer";
    const confidence = entry.confidence != null ? ` [confidence: ${entry.confidence.toFixed(2)}]` : "";
    const lowConf    = (entry.confidence ?? 1) < 0.60 ? " [LOW CONFIDENCE]" : "";

    return `- ${from} → ${to}: ${role} at ${employer}${confidence}${lowConf}`;
  });

  return `Employment History (chronological):\n${lines.join("\n")}`;
}

function buildSkillTrajectory(ctx) {
  const skills = ctx.skills || [];
  if (skills.length === 0) return "No skill data recorded.";

  // Group skills by evidence type
  const byEvidence = {};
  for (const s of skills) {
    const key = s.evidence || "unknown";
    if (!byEvidence[key]) byEvidence[key] = [];
    byEvidence[key].push(s);
  }

  const sections = Object.entries(byEvidence).map(([evidence, items]) => {
    const skillList = items
      .map((s) => {
        const since   = s.acquired_at || "unknown";
        const lowConf = (s.confidence ?? 1) < 0.60 ? " [LOW CONFIDENCE]" : "";
        return `  • ${s.skill} (since ${since})${lowConf}`;
      })
      .join("\n");
    return `${evidence.toUpperCase()}:\n${skillList}`;
  });

  return `Skill Trajectory:\n${sections.join("\n\n")}`;
}

function buildInstitutionGraph(ctx) {
  const career    = ctx.career_timeline || [];
  const education = ctx.education       || [];

  if (career.length === 0 && education.length === 0) {
    return "No institutional affiliations recorded.";
  }

  const lines = [];
  for (const e of education) {
    const from   = e.from   || "?";
    const to     = e.to     || "present";
    const degree = e.degree || "degree unspecified";
    lines.push(`[EDUCATION]  ${from}–${to}: ${degree} — ${e.institution || "unknown"}`);
  }
  for (const e of career) {
    const from = e.from || "?";
    const to   = e.to   || "present";
    const role = e.role || "role unspecified";
    lines.push(`[EMPLOYMENT] ${from}–${to}: ${role} — ${e.employer || "unknown"}`);
  }

  return `Institutional Affiliations:\n${lines.join("\n")}`;
}

function buildResearchFootprint(ctx) {
  const domains     = ctx.research_domains || [];
  const coAuthors   = ctx.co_author_count  || 0;

  if (domains.length === 0 && coAuthors === 0) {
    return "No academic or research footprint recorded.";
  }

  const parts = [];
  if (domains.length > 0) {
    parts.push(`Research domains: ${domains.join(", ")}`);
  }
  if (coAuthors > 0) {
    parts.push(`Co-author network size: ${coAuthors} collaborator(s)`);
  }

  return `Research Footprint:\n${parts.join("\n")}`;
}

// ── Flag detection ─────────────────────────────────────────────────────────────

function detectFlags(ctx) {
  return {
    gaps_in_timeline:   hasTimelineGaps(ctx.career_timeline || []),
    conflicting_claims: ctx.conflict_flags_present || false,
    low_confidence_data: hasLowConfidenceData(ctx),
  };
}

/**
 * Detect unexplained employment gaps > EMPLOYMENT_GAP_MONTHS months.
 * Requires YYYY-MM format on valid_from/valid_to fields.
 */
function hasTimelineGaps(timeline) {
  if (timeline.length < 2) return false;

  // Only analyse entries with parseable dates
  const dated = timeline
    .filter((e) => e.from && /^\d{4}-\d{2}$/.test(e.from))
    .sort((a, b) => a.from.localeCompare(b.from));

  for (let i = 1; i < dated.length; i++) {
    const prevTo   = dated[i - 1].to;
    const currFrom = dated[i].from;

    if (!prevTo || prevTo === "present") continue; // ongoing role — no gap

    const gapMonths = monthDiff(prevTo, currFrom);
    if (gapMonths > EMPLOYMENT_GAP_MONTHS) return true;
  }

  return false;
}

function hasLowConfidenceData(ctx) {
  const allItems = [
    ...(ctx.career_timeline || []),
    ...(ctx.skills          || []),
    ...(ctx.education       || []),
  ];
  return allItems.some((item) => (item.confidence ?? 1) < 0.60);
}

/**
 * Compute months between two YYYY-MM strings.
 */
function monthDiff(fromStr, toStr) {
  const [fromY, fromM] = fromStr.split("-").map(Number);
  const [toY,   toM]   = toStr.split("-").map(Number);
  return (toY - fromY) * 12 + (toM - fromM);
}

module.exports = { runReasoningAgent };