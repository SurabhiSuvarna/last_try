"use strict";

require("dotenv").config({ path: "./config/.env" });

const { v4: uuidv4 } = require("uuid");
const { kafka, TOPICS } = require("../src/kafka/client");

/* =========================
   BASE FIXTURE GENERATOR
========================= */

function createHighEntity(id, name, org, location) {
  return {
    entity_id: id,
    schema_version: "1.0",
    resolved_at: new Date().toISOString(),
    confidence_score: 0.95 + Math.random() * 0.04,
    resolution_method: "probabilistic",
    aliases: [
      { type: "username", value: uuidv4(), platform: "github", confidence: 0.95, source: "maigret" }
    ],
    attributes: {
      name_variants: [name],
      locations: [location],          // ✅ proper "City, Country" format
      languages: ["en"],
      institutions: [org],
      research_domains: ["AI", "ML"],
      co_authors: []
    },
    sources: [
      { tool: "maigret", ingested_at: new Date().toISOString(), reliability_weight: 0.8 }
    ],
    merge_history: [],
    quality_flags: {
      low_confidence: false,
      conflicting_data: false,
      quarantined: false,
      needs_review: false
    },
    data_governance: {
      retention_expires_at: "2026-10-01T00:00:00Z",
      legal_basis: "legitimate_interest",
      erasure_requested: false,
      rectification_pending: false
    }
  };
}

function createConflictEntity(id) {
  return {
    entity_id: id,
    schema_version: "1.0",
    resolved_at: new Date().toISOString(),
    confidence_score: 0.7,
    resolution_method: "hybrid",
    aliases: [
      { type: "username", value: uuidv4(), platform: "twitter", confidence: 0.7,  source: "maigret" },
      { type: "username", value: uuidv4(), platform: "twitter", confidence: 0.68, source: "blackbird" }
    ],
    attributes: {
      name_variants: ["Conflict User"],
      locations: ["New York, US", "London, UK"],   // ✅ proper "City, Country" format
      languages: ["en"],
      institutions: ["Conflicting Org"],
      research_domains: ["AI"],
      co_authors: []
    },
    sources: [
      { tool: "maigret",     ingested_at: new Date().toISOString(), reliability_weight: 0.7 },
      { tool: "blackbird",   ingested_at: new Date().toISOString(), reliability_weight: 0.68 }
    ],
    merge_history: [],
    quality_flags: {
      low_confidence:   true,
      conflicting_data: true,
      quarantined:      false,
      needs_review:     true
    },
    data_governance: {
      retention_expires_at: "2026-10-01T00:00:00Z",
      legal_basis:          "legitimate_interest",
      erasure_requested:    false,
      rectification_pending: false
    }
  };
}

/* =========================
   WRAPPER
========================= */

function wrap(payload) {
  return {
    envelope: {
      message_id:    uuidv4(),
      topic:         "identity.resolved",
      schema_version: "1.0",
      emitted_at:    new Date().toISOString(),
      source_phase:  "phase_1",
    },
    payload,
  };
}

/* =========================
   SEED FUNCTION
========================= */

async function seed() {
  console.log("[seed] Connecting to Kafka...");
  const producer = kafka.producer({ allowAutoTopicCreation: false });
  await producer.connect();

  // ✅ Each person now has a proper "City, Country" location
  const people = [
    ["person-001", "Alice",   "Google",    "San Francisco, US"],
    ["person-002", "Bob",     "Microsoft", "Seattle, US"],
    ["person-003", "Charlie", "Amazon",    "Seattle, US"],
    ["person-004", "David",   "Meta",      "Menlo Park, US"],
    ["person-005", "Eva",     "Netflix",   "Los Angeles, US"],
  ];

  const messages = [];

  /* 🔥 Generate MULTIPLE VERSIONS (evolution) — simulates record updates over time */
  for (let [id, name, org, location] of people) {
    for (let i = 0; i < 3; i++) {
      const entity = createHighEntity(id, name, org, location);
      entity.resolved_at = new Date(Date.now() + i * 1000).toISOString();
      messages.push({
        key:   id,
        value: JSON.stringify(wrap(entity))
      });
    }
  }

  /* 🔥 Conflict records — two sources disagree, routes to contradiction resolver */
  for (let i = 1; i <= 2; i++) {
    const conflict = createConflictEntity(`conflict-${i}`);
    messages.push({
      key:   conflict.entity_id,
      value: JSON.stringify(wrap(conflict))
    });
  }

  /* 🔥 Quarantine record — confidence too low, blocked at ingest */
  messages.push({
    key:   "mock-quarantine-001",
    value: JSON.stringify(wrap({
      entity_id:        "mock-quarantine-001",
      schema_version:   "1.0",
      resolved_at:      new Date().toISOString(),
      confidence_score: 0.3,
      resolution_method: "deterministic",
      aliases: [],
      attributes: {
        name_variants:    [],
        locations:        [],
        languages:        [],
        institutions:     [],
        research_domains: [],
        co_authors:       []
      },
      sources:       [],
      merge_history: [],
      quality_flags: {
        low_confidence:   true,
        conflicting_data: false,
        quarantined:      true,
        needs_review:     false
      },
      data_governance: {
        retention_expires_at:  "2026-10-01T00:00:00Z",
        legal_basis:           "legitimate_interest",
        erasure_requested:     false,
        rectification_pending: false
      }
    }))
  });

  await producer.send({ topic: TOPICS.RESOLVED, messages });

  console.log(`🚀 Published ${messages.length} messages to ${TOPICS.RESOLVED}`);
  console.log("");
  console.log("Records sent:");
  console.log("  ✅  5 people × 3 versions = 15 high-confidence records");
  console.log("  ⚠️   1 conflict record  (routes to contradiction resolver)");
  console.log("  🚫  1 quarantine record (blocked at ingest, score=0.3)");
  console.log("  ──────────────────────────────────────────────────────");
  console.log("  📦  Total: 17 messages");

  await producer.disconnect();
}

seed().catch(err => {
  console.error("[seed] Failed:", err);
  process.exit(1);
});