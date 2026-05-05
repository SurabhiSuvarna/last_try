"use strict";

require("dotenv").config({ path: "./config/.env" });
const { verifyConnectivity, runQuery, close } = require("../src/neo4j/client");

// Phase 3 adds DriftSnapshot nodes. Person node already exists from Phase 2.
const CONSTRAINTS = [
  // DriftSnapshot is keyed by entity_id + captured_at — no global unique key needed
  // Index is sufficient
];

const INDEXES = [
  "CREATE INDEX drift_entity_id   IF NOT EXISTS FOR (d:DriftSnapshot) ON (d.entity_id)",
  "CREATE INDEX drift_captured_at IF NOT EXISTS FOR (d:DriftSnapshot) ON (d.captured_at)",
];

async function initSchema() {
  console.log("[init-schema-phase3] Connecting to Neo4j...");
  await verifyConnectivity();

  console.log("[init-schema-phase3] Creating Phase 3 indexes...");
  for (const idx of INDEXES) {
    try {
      await runQuery(idx);
      console.log(`  ✓ ${idx.split("FOR")[0].trim()}`);
    } catch (err) {
      console.warn(`  ⚠ Skipped: ${err.message.slice(0, 80)}`);
    }
  }

  console.log("[init-schema-phase3] Done.");
  await close();
}

initSchema().catch((err) => {
  console.error("[init-schema-phase3] Failed:", err);
  process.exit(1);
});