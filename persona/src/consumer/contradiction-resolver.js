"use strict";

require("dotenv").config({ path: "./config/.env" });

const { kafka, TOPICS } = require("../kafka/client");
const { verifyConnectivity, runQuery } = require("../neo4j/client");
const { emitGraphContext } = require("../ingestion/graph-context-emitter");

const GROUP_ID = "resolver-final-v1";

async function run() {
  console.log("[resolver] Starting...");
  await verifyConnectivity();

  const consumer = kafka.consumer({ groupId: GROUP_ID });
  await consumer.connect();

  await consumer.subscribe({
    topic: TOPICS.CONFLICTS,
    fromBeginning: true,
  });

  console.log(`[resolver] Subscribed to ${TOPICS.CONFLICTS}`);

  await consumer.run({
    eachMessage: async ({ message }) => {
      let parsed;

      try {
        parsed = JSON.parse(message.value.toString());
      } catch (err) {
        console.error("Parse error:", err.message);
        return;
      }

      const { entity_id: entityId, payload } = parsed;

      console.log(`[resolver] Processing ${entityId}`);

      await resolveConflict(entityId, payload);
    },
  });
}

// 🔥 SMART CONFLICT RESOLUTION

async function resolveConflict(entityId, payload) {
  const institutions = payload.attributes?.institutions || [];

  for (const inst of institutions) {
    const org = inst.toLowerCase().trim();

    const existing = await runQuery(
      `
      MATCH (p:Person {entity_id: $entity_id})-[r:WORKED_AT]->(o:Organization {name_normalized: $org})
      WHERE r.valid_to IS NULL
      RETURN r.confidence AS confidence
      `,
      { entity_id: entityId, org }
    );

    const incomingConfidence = payload.confidence_score || 0.7;
    const existingConfidence = existing[0]?.get("confidence") || 0;

    if (incomingConfidence > existingConfidence) {
      console.log(`[resolver] EVOLVE for ${org}`);
      await evolveRelationship(entityId, org, payload);
    } else {
      console.log(`[resolver] IGNORE for ${org}`);
    }
  }
}

// 🔥 EVOLUTION

async function evolveRelationship(entityId, org, payload) {
  const now = new Date().toISOString();

  await runQuery(`MERGE (o:Organization {name_normalized: $org})`, { org });

  // close old
  await runQuery(
    `
    MATCH (p:Person {entity_id: $entity_id})-[old:WORKED_AT]->(o:Organization {name_normalized: $org})
    WHERE old.valid_to IS NULL
    SET old.valid_to = $now
    `,
    { entity_id: entityId, org, now }
  );

  // create new
  await runQuery(
    `
    MATCH (p:Person {entity_id: $entity_id})
    MATCH (o:Organization {name_normalized: $org})

    CREATE (p)-[new:WORKED_AT]->(o)
    SET new.valid_from = $now,
        new.valid_to   = null,
        new.recorded_at = datetime(),
        new.confidence  = $confidence,
        new.version_id  = randomUUID()
    `,
    {
      entity_id: entityId,
      org,
      now,
      confidence: payload.confidence_score || 0.7,
    }
  );

  // version chain (node-based)
  await runQuery(
    `
    CREATE (v1:WorkVersion {timestamp: $now})
    CREATE (v2:WorkVersion {timestamp: $now})
    CREATE (v1)-[:EVOLVES_TO]->(v2)
    `,
    { now }
  );

  console.log(`[resolver] ✅ Evolution done for ${org}`);

  // 🔥 SEND TO GRAPH CONTEXT
  await emitGraphContext(entityId, payload.quality_flags);
}

run();