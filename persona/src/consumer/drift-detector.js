"use strict";

require("dotenv").config({ path: "./config/.env" });

const { kafka, TOPICS, publish }         = require("../kafka/client");
const { verifyConnectivity }             = require("../neo4j/client");
const { auditLog }                       = require("../utils/audit");
const { smoothVector }                   = require("../drift/ema");
const { cosineDistance }                 = require("../drift/cosine");
const {
  saveSnapshot,
  getRecentSnapshots,
  getBaselineSnapshot,
  snapshotToVector,
} = require("../drift/drift-store");

const GROUP_ID = process.env.KAFKA_GROUP_ID_DRIFT || "cg.phase3.drift.detector";

// Configurable thresholds — per spec Section 4.4.2
const DRIFT_THRESHOLD = parseFloat(process.env.DRIFT_THRESHOLD || "0.35");
const ALERT_THRESHOLD = parseFloat(process.env.ALERT_THRESHOLD || "0.55");

// Minimum snapshots required before drift detection is meaningful
const MIN_SNAPSHOTS = parseInt(process.env.DRIFT_MIN_SNAPSHOTS || "3", 10);

async function run() {
  console.log("[drift-detector] Starting...");
  await verifyConnectivity();

  const consumer = kafka.consumer({ groupId: GROUP_ID });
  await consumer.connect();

  // Drift detector subscribes to graph_context updates.
  // Each update carries the latest state of a person's online presence.
  await consumer.subscribe({ topic: TOPICS.GRAPH_CONTEXT, fromBeginning: false });

  console.log(`[drift-detector] Subscribed to ${TOPICS.GRAPH_CONTEXT} as ${GROUP_ID}`);

  await consumer.run({
    eachMessage: async ({ message }) => {
      let ctx;
      try {
        ctx = JSON.parse(message.value?.toString());
        if (!ctx?.entity_id) throw new Error("Missing entity_id");
      } catch (err) {
        console.error("[drift-detector] Malformed message:", err.message);
        return;
      }

      const entityId = ctx.entity_id;

      try {
        await detectDrift(entityId, ctx);
      } catch (err) {
        console.error(`[drift-detector] Drift detection failed for ${entityId}:`, err.message);
        await auditLog({
          action:   "DRIFT_DETECTION_FAILURE",
          entityId,
          detail: { error: err.message },
        });
      }
    },
  });
}

async function detectDrift(entityId, ctx) {
  // Build a behavioral snapshot from the graph context payload.
  // In production this would be enriched by platform signals (posting frequency,
  // sentiment scores, etc.) from a dedicated behavioral data pipeline.
  // For now we derive proxy signals from what graph context carries.
  const snapshot = buildSnapshot(ctx);

  // Persist snapshot to Neo4j for historical series
  await saveSnapshot(entityId, snapshot);

  // Fetch historical series and baseline
  const snapshots = await getRecentSnapshots(entityId, 20);
  const baseline  = await getBaselineSnapshot(entityId);

  if (snapshots.length < MIN_SNAPSHOTS || !baseline) {
    console.log(`[drift-detector] ${entityId} — insufficient history (${snapshots.length}/${MIN_SNAPSHOTS}), skipping`);
    return;
  }

  // Smooth the recent signal series via EMA
  const vectorSeries    = snapshots.map(snapshotToVector);
  const smoothedCurrent = smoothVector(vectorSeries);
  const baselineVector  = snapshotToVector(baseline);

  // Cosine distance between baseline and smoothed current
  const distance   = cosineDistance(baselineVector, smoothedCurrent);
  const driftLevel = classifyDrift(distance);

  console.log(
    `[drift-detector] ${entityId} — distance=${distance.toFixed(4)}, level=${driftLevel}`
  );

  await auditLog({
    action:   "DRIFT_COMPUTED",
    entityId,
    detail: {
      drift_level:       driftLevel,
      drift_score:       distance,
      snapshot_count:    snapshots.length,
      baseline_captured: baseline.captured_at,
    },
  });

  if (driftLevel === "ALERT") {
    console.error(`[drift-detector] ⚠️  DRIFT ALERT for ${entityId} — score=${distance.toFixed(4)}`);

    // Route to quarantine topic for senior analyst escalation
    await publish(TOPICS.QUARANTINE, entityId, {
      entity_id:   entityId,
      reason:      "behavioral_drift_alert",
      drift_level: driftLevel,
      drift_score: distance,
      snapshot_count: snapshots.length,
      baseline_captured_at: baseline.captured_at,
    });

    await auditLog({
      action:   "DRIFT_ALERT_ESCALATED",
      entityId,
      detail: { drift_score: distance, escalated_to: "senior_analyst" },
    });
  }

  if (driftLevel === "DRIFT") {
    console.warn(`[drift-detector] Drift detected for ${entityId} — score=${distance.toFixed(4)}`);
    // DRIFT level is logged and surfaced in the next persona report via the DriftResult
    // No immediate HITL escalation — monitored
  }
}

// ── Helpers ────────────────────────────────────────────────────────────────────

/**
 * Build a behavioral snapshot from graph context.
 * Real implementation would ingest platform behavioral signals here.
 * Proxy signals from graph context:
 *   - co_author_count change → network_change_score
 *   - skills count as activity proxy → posting_frequency
 *   - conflict_flags → sentiment proxy (conflicts = negative signal)
 */
function buildSnapshot(ctx) {
  const skillCount    = (ctx.skills || []).length;
  const coAuthors     = ctx.co_author_count || 0;
  const hasConflicts  = ctx.conflict_flags_present ? 1 : 0;

  return {
    captured_at:          ctx.graph_snapshot_at || new Date().toISOString(),
    posting_frequency:    normalise(skillCount,  0, 50),   // proxy: more skills = more active
    sentiment_score:      1 - hasConflicts * 0.5,           // conflicts drag sentiment negative
    topic_vector:         deriveTopicVector(ctx),
    network_change_score: normalise(coAuthors, 0, 100),
    style_score:          0.5,                              // style consistency — needs dedicated NLP pipeline
  };
}

/**
 * Derive a simple topic vector from research domains and career employers.
 * Each element is a 0-1 presence weight (1 = present, 0 = absent),
 * using a fixed vocabulary of 8 broad categories.
 */
const TOPIC_VOCAB = ["ml", "nlp", "security", "finance", "academic", "engineering", "management", "research"];

function deriveTopicVector(ctx) {
  const domains    = (ctx.research_domains || []).map((d) => d.toLowerCase());
  const employers  = (ctx.career_timeline  || []).map((e) => (e.employer || "").toLowerCase());
  const allText    = [...domains, ...employers].join(" ");

  return TOPIC_VOCAB.map((term) => allText.includes(term) ? 1 : 0);
}

function classifyDrift(distance) {
  if (distance > ALERT_THRESHOLD) return "ALERT";
  if (distance > DRIFT_THRESHOLD) return "DRIFT";
  return "STABLE";
}

/**
 * Normalise a value to [0, 1] given known min/max.
 */
function normalise(value, min, max) {
  if (max === min) return 0;
  return Math.min(1, Math.max(0, (value - min) / (max - min)));
}

process.on("SIGTERM", () => { console.log("[drift-detector] Shutting down"); process.exit(0); });
process.on("SIGINT",  () => { console.log("[drift-detector] Shutting down"); process.exit(0); });

run().catch((err) => {
  console.error("[drift-detector] Fatal error:", err);
  process.exit(1);
});