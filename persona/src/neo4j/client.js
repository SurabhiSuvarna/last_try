"use strict";

require("dotenv").config({ path: "./config/.env" });
const neo4j = require("neo4j-driver");

const driver = neo4j.driver(
  process.env.NEO4J_URI      || "bolt://localhost:7687",
  neo4j.auth.basic(
    process.env.NEO4J_USER   || "neo4j",
    process.env.NEO4J_PASSWORD || "phase2secret"
  ),
  {
    maxConnectionPoolSize:        50,
    connectionAcquisitionTimeout: 10000,
  }
);

async function verifyConnectivity() {
  await driver.verifyConnectivity();
  console.log("[neo4j] Connected");
}

async function runQuery(cypher, params = {}) {
  const session = driver.session();
  try {
    const result = await session.run(cypher, params);
    return result.records;
  } finally {
    await session.close();
  }
}

async function close() {
  await driver.close();
}

module.exports = { driver, verifyConnectivity, runQuery, close };