"use strict";

const { v4: uuidv4 } = require("uuid");
const { publish, TOPICS } = require("../kafka/client");

/**
 * Emit an immutable audit event to audit.events.
 * Mirrors Phase 2 audit.js — all pipeline decisions must be logged.
 */
async function auditLog({ action, entityId, analystId = "system", detail = {} }) {
  const event = {
    event_id:   uuidv4(),
    emitted_at: new Date().toISOString(),
    action,
    entity_id:  entityId,
    analyst_id: analystId,
    detail,
  };

  try {
    await publish(TOPICS.AUDIT, entityId, event);
  } catch (err) {
    // Audit failures must NOT crash the pipeline — log and continue
    console.error(`[audit] Failed to emit audit event for ${entityId}:`, err.message);
  }
}

module.exports = { auditLog };