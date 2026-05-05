
const express = require("express");
const cors    = require("cors");
const { runQuery } = require("./src/neo4j/client");

const app = express();
app.use(cors());
app.use(express.static("public"));

app.get("/graph", async (req, res) => {
  const mode = req.query.mode || "evolution";
  try {
    let query;
    if (mode === "current") {
      query = `
        MATCH (p:Person)-[r:WORKED_AT]->(o:Organization)
        WHERE r.valid_to IS NULL AND o.name_normalized <> 'fallback-org'
        RETURN p, r, o AS n LIMIT 50
      `;
    } else {
      query = `
        MATCH (p:Person)-[r]->(n)
        WHERE NOT (n:DriftSnapshot)
        AND NOT (n:TemporalInterval)
        AND NOT n:WorkVersion
        RETURN p, r, n LIMIT 500
      `;
    }

    const records = await runQuery(query);
    const nodesMap = new Map();
    const edges = [];

    records.forEach(record => {
      const p = record.get("p");
      const n = record.get("n");
      const r = record.get("r");

      const personId = `n_${p.identity.low}`;
      if (!nodesMap.has(personId)) {
        nodesMap.set(personId, {
          id: personId, labels: p.labels,
          label: p.properties.entity_id ? `Person\n${p.properties.entity_id.slice(0,12)}` : "Person"
        });
      }

      const connId = `n_${n.identity.low}`;
      if (!nodesMap.has(connId)) {
        const props = n.properties;
        let displayLabel = "";
        if (props.name_normalized)    displayLabel = props.name_normalized;
        else if (props.entity_id)     displayLabel = props.entity_id.slice(0,14);
        else if (props.value_hash)    displayLabel = `alias\n${props.value_hash.slice(0,8)}`;
        else if (props.city)          displayLabel = `${props.city}, ${props.country || ""}`;
        else                          displayLabel = n.labels[0] || "node";
        nodesMap.set(connId, { id: connId, labels: n.labels, label: displayLabel });
      }

      edges.push({ from: personId, to: connId, type: r.type });
    });

    res.json({ nodes: Array.from(nodesMap.values()), edges });
  } catch (err) {
    console.error("❌ /graph error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

app.get("/current", async (_req, res) => {
  try {
    const result = await runQuery(`
     MATCH (p:Person)-[r:WORKED_AT]->(o:Organization)
  WHERE r.valid_to IS NULL AND o.name_normalized <> 'fallback-org'
  RETURN DISTINCT o.name_normalized AS org, r.valid_from AS from
  ORDER BY from DESC LIMIT 5


    `);
    res.json(result.map(r => ({ org: r.get("org"), from: r.get("from") || "unknown" })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/persona", async (_req, res) => {
  try {
    const result = await runQuery(`
      MATCH (p:Person)-[:WORKED_AT]->(o:Organization)
      WHERE o.name_normalized <> 'fallback-org'
      RETURN DISTINCT o.name_normalized AS org, count(p) AS person_count
      ORDER BY person_count DESC
    `);
    const orgs = result.map(r => r.get("org")).filter(Boolean);

    // Also get person count
    const personResult = await runQuery(`MATCH (p:Person) RETURN count(p) AS total`);
    const totalPeople = personResult[0]?.get("total")?.toNumber() || 0;

    res.json({
      summary: orgs.length
        ? `${totalPeople} people in the graph. Employers found: ${orgs.join(", ")}.`
        : "No organization data found.",
      total_people: totalPeople,
      orgs
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Kafka consumer to capture persona reports in memory ──────────────────────
const { kafka } = require("./src/kafka/client");
const reports = new Map();

async function startReportConsumer() {
  const consumer = kafka.consumer({ groupId: "cg.ui.report.viewer" });
  await consumer.connect();
  await consumer.subscribe({ topic: "persona.reports", fromBeginning: true });
  await consumer.run({
    eachMessage: async ({ message }) => {
      try {
        const report = JSON.parse(message.value?.toString());
        if (report?.entity_id) {
          reports.set(report.entity_id, report);
          console.log(`[report-viewer] Captured report for ${report.entity_id}`);
        }
      } catch (err) {
        console.error("[report-viewer] Failed to parse report:", err.message);
      }
    }
  });
}

// ── /reports — list all captured reports ─────────────────────────────────────
app.get("/reports", (_req, res) => {
  const list = Array.from(reports.values()).map(r => ({
    report_id:    r.report_id,
    entity_id:    r.entity_id,
    generated_at: r.generated_at,
    report_type:  r.report_type,
    trust_score:  r.resume_verification?.trust_score ?? null,
    verdict:      r.resume_verification?.verdict     ?? null,
    requires_review: r.hitl_status?.requires_review  || false,
    risk_flag_count: (r.risk_flags || []).length,
    overall_confidence: r.confidence_assessment?.overall ?? null,
  }));
  res.json(list);
});

// ── /reports/:entityId — full report detail ───────────────────────────────────
app.get("/reports/:entityId", (req, res) => {
  const report = reports.get(req.params.entityId);
  if (!report) return res.status(404).json({ error: "Report not found" });
  res.json(report);
});

startReportConsumer().catch(err => console.error("[report-viewer] Consumer error:", err.message));

app.listen(3001, () => console.log("🚀 Server running on port 3001"));