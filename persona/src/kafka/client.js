
"use strict";

require("dotenv").config({ path: "./config/.env" });
const { Kafka, logLevel, CompressionTypes, CompressionCodecs } = require("kafkajs");
const SnappyCodec = require("kafkajs-snappy");

// Register snappy codec
CompressionCodecs[CompressionTypes.Snappy] = SnappyCodec;

const kafka = new Kafka({
  clientId: "phase2-evokg",
  brokers: (process.env.KAFKA_BROKERS || "localhost:9092").split(","),
  logLevel: logLevel.WARN,
  retry: {
    initialRetryTime: 300,
    retries: 10,
  },
  ssl: process.env.KAFKA_SSL === "true",
  sasl: process.env.KAFKA_SASL_ENABLED === "true" ? {
    mechanism: process.env.KAFKA_SASL_MECHANISM || "plain",
    username: process.env.KAFKA_SASL_USERNAME,
    password: process.env.KAFKA_SASL_PASSWORD,
  } : undefined,
});

const TOPICS = {
  // Phase 2
  RESOLVED:        process.env.KAFKA_TOPIC_RESOLVED        || "identity.resolved",
  CONFLICTS:       process.env.KAFKA_TOPIC_CONFLICTS       || "identity.conflicts",
  QUARANTINE:      process.env.KAFKA_TOPIC_QUARANTINE      || "identity.quarantine",
  GRAPH_CONTEXT:   process.env.KAFKA_TOPIC_GRAPH_CONTEXT   || "identity.graph_context",
  AUDIT:           process.env.KAFKA_TOPIC_AUDIT           || "audit.events",
  DLQ_INGEST:      process.env.KAFKA_TOPIC_DLQ_INGEST      || "dlq.phase2.ingest_failures",
  DLQ_SCHEMA:      process.env.KAFKA_TOPIC_DLQ_SCHEMA      || "dlq.schema_unsupported",
  DLQ_QUARANTINE:  process.env.KAFKA_TOPIC_DLQ_QUARANTINE  || "dlq.quarantine_violations",
  // Phase 3
  PERSONA_REPORTS: process.env.KAFKA_TOPIC_PERSONA_REPORTS || "persona.reports",
  DLQ_SYNTHESIS:   process.env.KAFKA_TOPIC_DLQ_SYNTHESIS   || "dlq.phase3.synthesis_failures",
};

const SUPPORTED_SCHEMA_VERSIONS = (
  process.env.SUPPORTED_SCHEMA_VERSIONS || "1.0"
).split(",").map((v) => v.trim());

const VALID_LEGAL_BASIS = ["legitimate_interest", "public_interest", "consent"];

// Shared producer — created once and reused across workers
let _producer = null;
async function getProducer() {
  if (_producer) return _producer;
  _producer = kafka.producer({ allowAutoTopicCreation: false });
  await _producer.connect();
  return _producer;
}

async function publish(topic, key, value) {
  const producer = await getProducer();
  await producer.send({
    topic,
    messages: [{ key: String(key), value: JSON.stringify(value) }],
  });
}

module.exports = { kafka, TOPICS, SUPPORTED_SCHEMA_VERSIONS, VALID_LEGAL_BASIS, publish };