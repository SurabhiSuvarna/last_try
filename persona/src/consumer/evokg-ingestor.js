"use strict";

const { CompressionTypes, CompressionCodecs } = require('kafkajs');
const SnappyCodec = require('kafkajs-snappy');
CompressionCodecs[CompressionTypes.Snappy] = SnappyCodec;

require("dotenv").config({ path: "./config/.env" });
const { kafka, TOPICS, publish }             = require("../kafka/client");
const { verifyConnectivity }                 = require("../neo4j/client");
const { validateRecord, getConfidenceTier }  = require("../utils/validator");
const { ingestGoldenRecord }                 = require("../ingestion/graph-writer");
const { emitGraphContext }                   = require("../ingestion/graph-context-emitter");
const { auditLog }                           = require("../utils/audit");

const GROUP_ID = process.env.KAFKA_GROUP_ID || "cg.phase2.evokg.ingestor";

async function run() {
  console.log("[evokg-ingestor] Starting...");

  await verifyConnectivity();

  const consumer = kafka.consumer({ groupId: GROUP_ID });
  await consumer.connect();
  await consumer.subscribe({ topic: TOPICS.RESOLVED, fromBeginning: false });

  console.log(`[evokg-ingestor] Subscribed to ${TOPICS.RESOLVED} as ${GROUP_ID}`);

  await consumer.run({
    eachMessage: async ({ topic, partition, message }) => {
      const rawValue = message.value?.toString();

      // ── Parse ──────────────────────────────────────────────────────────────
      let envelope, payload;
      try {
        const parsed = JSON.parse(rawValue);
        envelope = parsed.envelope;
        payload  = parsed.payload;
        if (!envelope || !payload) throw new Error("Missing envelope or payload");
      } catch (err) {
        console.error("[evokg-ingestor] Malformed message — routing to DLQ:", err.message);
        await publish(TOPICS.DLQ_INGEST, message.key?.toString() || "unknown", {
          reason: "JSON parse failure",
          raw:    rawValue,
          error:  err.message,
        });
        return;
      }

      const entityId       = payload.entity_id;
const resumeText     = payload.resume_text || "";
const jobDescription = payload.job_description || "";

      console.log(`[evokg-ingestor] Received entity ${entityId} (confidence: ${payload.confidence_score}, resume: ${resumeText.length} chars)`);

      // ── Guard clauses ──────────────────────────────────────────────────────
      const validation = validateRecord(envelope, payload);
      if (!validation.valid) {
        console.warn(`[evokg-ingestor] Rejected ${entityId}: ${validation.reason}`);
        await publish(validation.dlqTopic, entityId, {
          entity_id: entityId,
          reason:    validation.reason,
          envelope,
          payload,
        });
        await auditLog({
          action:   "REJECT",
          entityId,
          detail: { reason: validation.reason, dlq: validation.dlqTopic },
        });
        if (validation.escalate) {
          console.error(`[evokg-ingestor] ESCALATE — erasure requested for ${entityId}`);
        }
        return;
      }

      // ── Confidence routing ─────────────────────────────────────────────────
      const tier = getConfidenceTier(payload.confidence_score);

      if (tier === "BLOCKED") {
        await publish(TOPICS.DLQ_QUARANTINE, entityId, {
          entity_id: entityId,
          reason:    "Score below 0.40 arrived on resolved topic — routing to quarantine violations",
          payload,
        });
        await auditLog({ action: "QUARANTINE_VIOLATION", entityId,
          detail: { score: payload.confidence_score } });
        return;
      }

      // HITL routing for needs_review and conflicting data
      if (payload.quality_flags?.needs_review || payload.quality_flags?.conflicting_data) {
        await publish(TOPICS.CONFLICTS, entityId, {
          entity_id:  entityId,
          reason:     "needs_review or conflicting_data flagged",
          payload,
        });
        await auditLog({ action: "HITL_ROUTE", entityId,
          detail: { flags: payload.quality_flags } });
        console.log(`[evokg-ingestor] Routed ${entityId} to conflicts topic for HITL`);
      }

      // ── Ingest to Neo4j ────────────────────────────────────────────────────
      try {
        await ingestGoldenRecord(payload);
        await auditLog({
          action:   "INGEST",
          entityId,
          detail: { tier, confidence: payload.confidence_score },
        });
        console.log(`[evokg-ingestor] Ingested ${entityId} (tier: ${tier})`);
      } catch (err) {
        console.error(`[evokg-ingestor] Neo4j write failed for ${entityId}:`, err.message);
        await publish(TOPICS.DLQ_INGEST, entityId, {
          entity_id: entityId,
          reason:    "Neo4j write failure",
          error:     err.message,
          payload,
        });
        await auditLog({ action: "INGEST_FAILURE", entityId, detail: { error: err.message } });
        return;
      }

      // ── Emit graph context for Phase 3 (pass resume_text through) ──────────
      try {
        await emitGraphContext(entityId, payload, resumeText, jobDescription);
      } catch (err) {
        console.error(`[evokg-ingestor] Graph context emit failed for ${entityId}:`, err.message);
      }
    },
  });
}

process.on("SIGTERM", async () => {
  console.log("[evokg-ingestor] SIGTERM received — shutting down");
  process.exit(0);
});

process.on("SIGINT", async () => {
  console.log("[evokg-ingestor] SIGINT received — shutting down");
  process.exit(0);
});

run().catch((err) => {
  console.error("[evokg-ingestor] Fatal error:", err);
  process.exit(1);
});