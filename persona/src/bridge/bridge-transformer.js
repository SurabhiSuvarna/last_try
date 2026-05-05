

"use strict";

/**
 * bridge-transformer.js
 *
 * Consumes `osint.raw.maigret.v1` events from the oSHInT Python pipeline
 * and republishes them as `identity.resolved` messages in the envelope
 * format that Persona's evokg-ingestor.js expects.
 *
 * This is the ONLY file needed to connect the two pipelines.
 *
 * Schema mapping:
 *   MaigretEvent (oSHInT)  →  identity.resolved envelope (Persona)
 *   ─────────────────────────────────────────────────────────────────
 *   event_id               →  envelope.message_id
 *   emitted_at             →  envelope.emitted_at
 *   query.username         →  payload.entity_id  (hashed for GDPR)
 *   profiles[].confidence  →  payload.confidence_score (averaged)
 *   stats.skipped_malformed→  payload.quality_flags.low_confidence
 *   profiles count         →  payload.quality_flags.conflicting_data
 */

require("dotenv").config({ path: "./config/.env" });

const { Kafka, logLevel, CompressionTypes, CompressionCodecs } = require("kafkajs");
const SnappyCodec = require("kafkajs-snappy");
const { createHmac } = require("crypto");
const { v4: uuidv4 } = require("uuid");

// Register snappy codec — must be done before any Kafka consumer/producer is created
CompressionCodecs[CompressionTypes.Snappy] = SnappyCodec;

// ── Kafka client (uses same broker as client.js — localhost:9092) ─────────────

const kafka = new Kafka({
  clientId: "bridge-transformer",
  brokers:  (process.env.KAFKA_BROKERS || "localhost:9092").split(","),
  logLevel: logLevel.WARN,
  retry: { initialRetryTime: 300, retries: 10 },
});

const SOURCE_TOPIC = process.env.BRIDGE_SOURCE_TOPIC || "osint.raw.maigret.v1";
const SINK_TOPIC   = process.env.BRIDGE_SINK_TOPIC   || "identity.resolved";
const DLQ_TOPIC    = process.env.BRIDGE_DLQ_TOPIC    || "dlq.phase2.ingest_failures";
const GROUP_ID     = process.env.BRIDGE_GROUP_ID     || "cg.bridge.maigret-to-resolved";

// HMAC secret for pseudonymising usernames into entity_id
const HMAC_SECRET  = process.env.ENTITY_ID_HMAC_SECRET;

// Retention / governance defaults (override via env)
const RETENTION_DAYS = parseInt(process.env.RETENTION_DAYS || "365", 10);
const LEGAL_BASIS    = process.env.LEGAL_BASIS             || "legitimate_interest";

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Pseudonymise a username into a stable entity_id using HMAC-SHA256.
 * GDPR: the raw username never leaves the bridge; downstream sees only the hash.
 */
function pseudonymise(username) {
  return createHmac("sha256", HMAC_SECRET)
    .update(username.toLowerCase().trim())
    .digest("hex");
}

/**
 * Compute overall confidence score from a list of EventProfile objects.
 */
function computeConfidence(profiles, stats) {
  const scores = profiles
    .map((p) => parseFloat(p.confidence) || 0)
    .filter((s) => s > 0);

  if (scores.length === 0) return 0.0;

  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;

  const malformedRatio = stats.total_raw > 0
    ? (stats.skipped_malformed || 0) / stats.total_raw
    : 0;
  const penalty = Math.min(0.30, malformedRatio * 0.5);

  return parseFloat(Math.max(0, Math.min(1, avg - penalty)).toFixed(4));
}

/**
 * Derive quality_flags from the MaigretEvent stats and profiles.
 */
function deriveQualityFlags(profiles, confidenceScore, stats) {
  const platformCounts = {};
  for (const p of profiles) {
    if (p.verified) {
      platformCounts[p.platform] = (platformCounts[p.platform] || 0) + 1;
    }
  }
  const hasConflicts = Object.values(platformCounts).some((c) => c > 1);

  return {
    low_confidence:   confidenceScore < 0.60,
    conflicting_data: hasConflicts,
    quarantined:      confidenceScore < 0.20,
    needs_review:     (stats.skipped_malformed || 0) > 0,
  };
}

/**
 * Build the career_timeline array from profiles.
 */
function buildCareerTimeline(profiles) {
  return profiles
    .filter((p) => p.verified && p.platform && p.url)
    .map((p) => ({
      employer:   p.platform,
      role:       p.username || null,
      url:        p.url,
      from:       null,
      to:         null,
      confidence: parseFloat(p.confidence) || 0,
    }));
}

/**
 * Build the aliases array from profiles (for Neo4j Alias nodes).
 */
function buildAliases(profiles) {
  const seen = new Set();
  const aliases = [];

  for (const p of profiles) {
    if (!p.username) continue;
    const key = `${p.platform}:${p.username}`;
    if (seen.has(key)) continue;
    seen.add(key);

    aliases.push({
      type:       "username",
      value:      pseudonymise(p.username),
      platform:   p.platform,
      confidence: parseFloat(p.confidence) || 0,
      source:     "maigret",
    });
  }

  return aliases;
}

/**
 * Transform a MaigretEvent (oSHInT) into an identity.resolved envelope (Persona).
 */
function transformEvent(maigretEvent) {
  const { query, stats, profiles, event_id, emitted_at, schema_version } = maigretEvent;

  const entityId        = pseudonymise(query.username);
  const confidenceScore = computeConfidence(profiles, stats);
  const qualityFlags    = deriveQualityFlags(profiles, confidenceScore, stats);
  const careerTimeline  = buildCareerTimeline(profiles);
  const aliases         = buildAliases(profiles);

  const retentionExpires = new Date(
    Date.now() + RETENTION_DAYS * 24 * 60 * 60 * 1000
  ).toISOString();

  const envelope = {
    message_id:      uuidv4(),
    topic:           SINK_TOPIC,
    schema_version:  schema_version || "1.0",
    emitted_at:      new Date().toISOString(),
    source_phase:    "phase_1",
    source_event_id: event_id,
  };

  const payload = {
    entity_id:         entityId,
    schema_version:    schema_version || "1.0",
    resolved_at:       emitted_at || new Date().toISOString(),
    confidence_score:  confidenceScore,
    resolution_method: "deterministic",

    aliases,

    attributes: {
      name_variants:    [],
      locations:        [],
      languages:        [],
      institutions:     [],
      research_domains: [],
      co_authors:       [],
    },

    sources: [
      {
        tool:               "maigret",
        ingested_at:        emitted_at || new Date().toISOString(),
        reliability_weight: 0.75,
      },
    ],

    merge_history: [],

    quality_flags: qualityFlags,

    career_timeline:        careerTimeline,
    skills:                 [],
    education:              [],
    research_domains:       [],
    co_author_count:        0,
    conflict_flags_present: qualityFlags.conflicting_data,
    needs_review:           qualityFlags.needs_review,
    erasure_requested:      false,

    data_governance: {
      retention_expires_at:  retentionExpires,
      legal_basis:           LEGAL_BASIS,
      erasure_requested:     false,
      rectification_pending: false,
    },
  };

  return { envelope, payload };
}

// ── Main consumer loop ────────────────────────────────────────────────────────

async function run() {
  console.log("[bridge-transformer] Starting…");
  console.log(`[bridge-transformer] ${SOURCE_TOPIC} → ${SINK_TOPIC}`);

  const consumer = kafka.consumer({ groupId: GROUP_ID });
  const producer = kafka.producer({ allowAutoTopicCreation: false });

  await consumer.connect();
  await producer.connect();

  await consumer.subscribe({ topic: SOURCE_TOPIC, fromBeginning: false });
  console.log(`[bridge-transformer] Subscribed to ${SOURCE_TOPIC}`);

  await consumer.run({
    eachMessage: async ({ message }) => {
      const raw = message.value?.toString();

      // ── Parse ────────────────────────────────────────────────────────
      let maigretEvent;
      try {
        maigretEvent = JSON.parse(raw);
        if (!maigretEvent.query?.username) throw new Error("Missing query.username");
        if (!Array.isArray(maigretEvent.profiles)) throw new Error("Missing profiles[]");
      } catch (err) {
        console.error("[bridge-transformer] Parse error — routing to DLQ:", err.message);
        await producer.send({
          topic: DLQ_TOPIC,
          messages: [{
            key:   message.key?.toString() || "unknown",
            value: JSON.stringify({ reason: "parse_failure", error: err.message, raw }),
          }],
        });
        return;
      }

      // ── Transform ────────────────────────────────────────────────────
      let transformed;
      try {
        transformed = transformEvent(maigretEvent);
      } catch (err) {
        console.error("[bridge-transformer] Transform error for", maigretEvent.query?.username, err.message);
        await producer.send({
          topic: DLQ_TOPIC,
          messages: [{
            key:   maigretEvent.event_id || "unknown",
            value: JSON.stringify({ reason: "transform_failure", error: err.message, event_id: maigretEvent.event_id }),
          }],
        });
        return;
      }

      // ── Publish ──────────────────────────────────────────────────────
      const { envelope, payload } = transformed;

      // Quarantined records go to identity.quarantine, not identity.resolved
      const targetTopic = payload.quality_flags.quarantined
        ? "identity.quarantine"
        : SINK_TOPIC;

      await producer.send({
        topic: targetTopic,
        messages: [{
          key:   payload.entity_id,
          value: JSON.stringify({ envelope, payload }),
        }],
      });

      console.log(
        `[bridge-transformer] ✓ ${maigretEvent.query.username} → ${targetTopic}` +
        ` (confidence: ${payload.confidence_score}, profiles: ${maigretEvent.profiles.length})`
      );
    },
  });
}

// ── Graceful shutdown ─────────────────────────────────────────────────────────

process.on("SIGTERM", () => { console.log("[bridge-transformer] SIGTERM — shutting down"); process.exit(0); });
process.on("SIGINT",  () => { console.log("[bridge-transformer] SIGINT — shutting down");  process.exit(0); });

run().catch((err) => {
  console.error("[bridge-transformer] Fatal:", err);
  process.exit(1);
});