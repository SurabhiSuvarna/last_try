"use strict";

const { runQuery } = require("../neo4j/client");

/**
 * Persist a behavioral signal snapshot to Neo4j.
 * Uses a DriftSnapshot node keyed by entity_id + captured_at.
 *
 * Stored vector fields:
 *   posting_frequency, sentiment_score, topic_vector (JSON), network_change_score, style_score
 */
async function saveSnapshot(entityId, snapshot) {
  await runQuery(
    `
    MERGE (p:Person {entity_id: $entity_id})
    CREATE (d:DriftSnapshot {
      entity_id:            $entity_id,
      captured_at:          $captured_at,
      posting_frequency:    $posting_frequency,
      sentiment_score:      $sentiment_score,
      topic_vector:         $topic_vector,
      network_change_score: $network_change_score,
      style_score:          $style_score
    })
    CREATE (p)-[:HAS_DRIFT_SNAPSHOT]->(d)
    `,
    {
      entity_id:            entityId,
      captured_at:          snapshot.captured_at || new Date().toISOString(),
      posting_frequency:    snapshot.posting_frequency    ?? 0,
      sentiment_score:      snapshot.sentiment_score      ?? 0,
      topic_vector:         JSON.stringify(snapshot.topic_vector || []),
      network_change_score: snapshot.network_change_score ?? 0,
      style_score:          snapshot.style_score          ?? 0,
    }
  );
}

/**
 * Fetch the N most recent drift snapshots for an entity, oldest first.
 * Used to build the signal series for EMA smoothing.
 *
 * @param {string} entityId
 * @param {number} limit     - number of snapshots to fetch (default 20)
 */
async function getRecentSnapshots(entityId, limit = 20) {
  const records = await runQuery(
    `
    MATCH (p:Person {entity_id: $entity_id})-[:HAS_DRIFT_SNAPSHOT]->(d:DriftSnapshot)
    RETURN d.captured_at          AS captured_at,
           d.posting_frequency    AS posting_frequency,
           d.sentiment_score      AS sentiment_score,
           d.topic_vector         AS topic_vector,
           d.network_change_score AS network_change_score,
           d.style_score          AS style_score
    ORDER BY d.captured_at ASC
    LIMIT toInteger($limit)
    `,
    { entity_id: entityId, limit }
  );

  
  return records.map((r) => ({
    captured_at:          r.get("captured_at"),
    posting_frequency:    r.get("posting_frequency")    ?? 0,
    sentiment_score:      r.get("sentiment_score")      ?? 0,
    topic_vector:         JSON.parse(r.get("topic_vector") || "[]"),
    network_change_score: r.get("network_change_score") ?? 0,
    style_score:          r.get("style_score")          ?? 0,
  }));
}

/**
 * Fetch the baseline snapshot — the earliest snapshot on record.
 * This is the reference point for long-term drift measurement.
 */
async function getBaselineSnapshot(entityId) {
  const records = await runQuery(
    `
    MATCH (p:Person {entity_id: $entity_id})-[:HAS_DRIFT_SNAPSHOT]->(d:DriftSnapshot)
    RETURN d.posting_frequency    AS posting_frequency,
           d.sentiment_score      AS sentiment_score,
           d.topic_vector         AS topic_vector,
           d.network_change_score AS network_change_score,
           d.style_score          AS style_score,
           d.captured_at          AS captured_at
    ORDER BY d.captured_at ASC
    LIMIT 1
    `,
    { entity_id: entityId }
  );

  if (records.length === 0) return null;

  const r = records[0];
  return {
    captured_at:          r.get("captured_at"),
    posting_frequency:    r.get("posting_frequency")    ?? 0,
    sentiment_score:      r.get("sentiment_score")      ?? 0,
    topic_vector:         JSON.parse(r.get("topic_vector") || "[]"),
    network_change_score: r.get("network_change_score") ?? 0,
    style_score:          r.get("style_score")          ?? 0,
  };
}

/**
 * Flatten a snapshot into a numeric vector for cosine comparison.
 * topic_vector is averaged into a single scalar if multi-dimensional,
 * or zero-padded if missing.
 *
 * Dimensions: [posting_frequency, sentiment_score, avg_topic, network_change_score, style_score]
 */
function snapshotToVector(snapshot) {
  const topicVec = snapshot.topic_vector || [];
  const avgTopic = topicVec.length
    ? topicVec.reduce((a, b) => a + b, 0) / topicVec.length
    : 0;

  return [
    snapshot.posting_frequency    ?? 0,
    snapshot.sentiment_score      ?? 0,
    avgTopic,
    snapshot.network_change_score ?? 0,
    snapshot.style_score          ?? 0,
  ];
}

module.exports = { saveSnapshot, getRecentSnapshots, getBaselineSnapshot, snapshotToVector };