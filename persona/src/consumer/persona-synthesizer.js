
"use strict";

require("dotenv").config({ path: "./config/.env" });
const { runJobDescriptionVerifierAgent } = require("../agents/job-description-verifier-agent");

const { kafka, TOPICS, publish }             = require("../kafka/client");
const { auditLog }                           = require("../utils/audit");
const { runRetrievalAgent, QuarantineError, ErasureError } = require("../agents/retrieval-agent");
const { runReasoningAgent }                  = require("../agents/reasoning-agent");
const { runSynthesisAgent }                  = require("../agents/synthesis-agent");
const {
  checkHITLGate,
  buildReport,
  deriveRiskFlags,
  computeConfidenceAssessment,
} = require("../utils/report-schema");

const GROUP_ID    = process.env.KAFKA_GROUP_ID_SYNTHESIZER || "cg.phase3.persona.synthesizer";
const REPORT_TYPE = process.env.DEFAULT_REPORT_TYPE        || "full";

async function run() {
  console.log("[persona-synthesizer] Starting...");

  const consumer = kafka.consumer({ groupId: GROUP_ID });
  await consumer.connect();
  await consumer.subscribe({ topic: TOPICS.GRAPH_CONTEXT, fromBeginning: false });

  console.log(`[persona-synthesizer] Subscribed to ${TOPICS.GRAPH_CONTEXT} as ${GROUP_ID}`);

  await consumer.run({
    eachMessage: async ({ message }) => {
      let graphContext;
      try {
        graphContext = JSON.parse(message.value?.toString());
        if (!graphContext?.entity_id) throw new Error("Missing entity_id in payload");
      } catch (err) {
        console.error("[persona-synthesizer] Malformed message:", err.message);
        await publish(TOPICS.DLQ_SYNTHESIS, "unknown", {
          reason: "JSON parse failure",
          error:  err.message,
          raw:    message.value?.toString(),
        });
        return;
      }

      const entityId = graphContext.entity_id;
      console.log(`[persona-synthesizer] Processing entity ${entityId}`);

      try {
        await synthesize(entityId, graphContext);
      } catch (err) {
        if (err instanceof ErasureError || err instanceof QuarantineError) {
          console.warn(`[persona-synthesizer] Hard block for ${entityId}: ${err.message}`);
          await auditLog({ action: "SYNTHESIS_BLOCKED", entityId, detail: { reason: err.message } });
          return;
        }

        console.error(`[persona-synthesizer] Synthesis failed for ${entityId}:`, err.message);
        await publish(TOPICS.DLQ_SYNTHESIS, entityId, {
          entity_id: entityId,
          reason:    "Synthesis pipeline failure",
          error:     err.message,
        });
        await auditLog({
          action:   "SYNTHESIS_FAILURE",
          entityId,
          detail:   { error: err.message },
        });
      }
    },
  });
}

async function synthesize(entityId, graphContext) {

  // ── Agent 1: Retrieval ────────────────────────────────────────────────────
  const contextPackage = await runRetrievalAgent(graphContext, REPORT_TYPE);

  // ── Agent 2: Reasoning ────────────────────────────────────────────────────
  const reasoningBlocks = await runReasoningAgent(contextPackage);

  // ── Confidence assessment ─────────────────────────────────────────────────
  const confidenceAssessment = computeConfidenceAssessment(contextPackage);

  // ── Agent 2.5: Resume Verification ───────────────────────────────────────
  // ✅ Uses resume_text from fixture — no hardcoded fallback needed
  // If CertiSure API is set → calls CertiSure first, falls back to Groq
  // If CertiSure API not set → calls Groq directly
  // ── Agent 2.5: Job Description Verifier ─────────────────────────────────────
// Verifies candidate claims against the job description requirements.
// Falls back to OSINT graph comparison if no job description is present.
const resumeText     = graphContext.resume_text     || "";
const jobDescription = graphContext.job_description || "";
const resumeVerification = await runJobDescriptionVerifierAgent(
  resumeText,
  contextPackage,
  jobDescription,
);

  // ── HITL gate ─────────────────────────────────────────────────────────────
  const hitlCheck = checkHITLGate(
    contextPackage,
    null,
    confidenceAssessment.overall
  );

  if (hitlCheck.blocked) {
    console.warn(`[persona-synthesizer] HITL gate triggered for ${entityId}: ${hitlCheck.reason}`);

    const report = buildReport({
      entityId,
      reportType:      REPORT_TYPE,
      requestedBy:     "system",
      careerSummary:   null,
      skillsSummary:   null,
      researchSummary: null,
      riskFlags:       deriveRiskFlags(reasoningBlocks, null, resumeVerification),
      confidenceAssessment,
      driftResult:     null,
      resumeVerification,
      hitlStatus: {
        requiresReview:  true,
        reviewedBy:      null,
        reviewedAt:      null,
        overrideApplied: false,
      },
      dataGovernance: {
        legal_basis:          graphContext.legal_basis          || null,
        retention_expires_at: graphContext.retention_expires_at || null,
        erasure_requested:    graphContext.erasure_requested     || false,
      },
    });

    await publish(TOPICS.PERSONA_REPORTS, entityId, report);

    await auditLog({
      action:   "SYNTHESIS_HITL_BLOCK",
      entityId,
      detail: {
        reason:    hitlCheck.reason,
        escalate:  hitlCheck.escalate || false,
        report_id: report.report_id,
      },
    });

    if (hitlCheck.escalate) {
      console.error(`[persona-synthesizer] ⚠️  ESCALATE — ${entityId}: ${hitlCheck.reason}`);
    }
    return;
  }

  // ── Agent 3: Synthesis (LLM call) ─────────────────────────────────────────
  const sections = await runSynthesisAgent(reasoningBlocks, contextPackage, confidenceAssessment);

  // ── Assemble and emit final report ────────────────────────────────────────
  const riskFlags = deriveRiskFlags(reasoningBlocks, null, resumeVerification);

  const report = buildReport({
    entityId,
    reportType:      REPORT_TYPE,
    requestedBy:     "system",
    careerSummary:   sections.career_summary,
    skillsSummary:   sections.skills_summary,
    researchSummary: sections.research_summary,
    riskFlags,
    confidenceAssessment,
    driftResult:     null,
    resumeVerification,
    hitlStatus: {
      requiresReview:  false,
      reviewedBy:      null,
      reviewedAt:      null,
      overrideApplied: false,
    },
    dataGovernance: {
      legal_basis:          graphContext.legal_basis          || null,
      retention_expires_at: graphContext.retention_expires_at || null,
      erasure_requested:    false,
    },
  });

  await publish(TOPICS.PERSONA_REPORTS, entityId, report);

  await auditLog({
    action:   "SYNTHESIS_COMPLETE",
    entityId,
    detail: {
      report_id:          report.report_id,
      report_type:        REPORT_TYPE,
      overall_confidence: confidenceAssessment.overall,
      risk_flag_count:    riskFlags.length,
      trust_score:        resumeVerification?.verification?.trust_score ?? null,
    },
  });

  console.log(`[persona-synthesizer] ✓ Report emitted for ${entityId} (${report.report_id})`);
}

process.on("SIGTERM", () => { console.log("[persona-synthesizer] Shutting down"); process.exit(0); });
process.on("SIGINT",  () => { console.log("[persona-synthesizer] Shutting down"); process.exit(0); });

run().catch((err) => {
  console.error("[persona-synthesizer] Fatal error:", err);
  process.exit(1);
});