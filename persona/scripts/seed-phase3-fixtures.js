"use strict";

require("dotenv").config({ path: "./config/.env" });

const { v4: uuidv4 } = require("uuid");
const { kafka, TOPICS } = require("../src/kafka/client");

// ── Mock graph context payloads (as Phase 2 graph-context-emitter would emit) ──

// Fixture A: high-confidence, full data — should go straight to LLM synthesis
const FIXTURE_HIGH_CONTEXT = {
  entity_id:             "mock-high-001",
  graph_snapshot_at:     "2026-04-01T12:00:00Z",

  // ✅ Resume text — matches graph data exactly so trust score will be HIGH
  resume_text: `
    Worked at University of London as Research Associate from 2018 to 2020.
    Currently Senior ML Engineer at Acme Corp since 2020.
    Skills: NLP, Machine Learning, Python.
    Education: PhD Computer Science, University of London.
  `,

  career_timeline: [
    { employer: "university of london", role: "research associate", from: "2018-09", to: "2020-06", confidence: 0.93 },
    { employer: "acme corp",            role: "senior ml engineer", from: "2020-08", to: null,      confidence: 0.91 },
  ],
  skills: [
    { skill: "nlp",    acquired_at: "2018-09", evidence: "paper",   confidence: 0.95 },
    { skill: "ml",     acquired_at: "2019-01", evidence: "paper",   confidence: 0.92 },
    { skill: "python", acquired_at: "2020-01", evidence: "profile", confidence: 0.88 },
  ],
  education: [
    { institution: "university of london", degree: "phd computer science", from: "2015", to: "2018", confidence: 0.97 },
  ],
  research_domains:       ["nlp", "machine learning"],
  co_author_count:        7,
  conflict_flags_present: false,
  needs_review:           false,
  erasure_requested:      false,
  legal_basis:            "legitimate_interest",
  retention_expires_at:   "2027-04-01T00:00:00Z",
};

// Fixture B: conflict + needs_review — should trigger HITL gate
const FIXTURE_CONFLICT_CONTEXT = {
  entity_id:             "mock-conflict-001",
  graph_snapshot_at:     "2026-04-01T12:01:00Z",

  // ✅ Resume text — claims conflict with graph (overlapping employment dates)
  resume_text: `
    Worked at Company A as Engineer from 2019 to 2021.
    Worked at Company B as Consultant from 2020 to 2022.
    Skills: Java.
  `,

  career_timeline: [
    { employer: "company a", role: "engineer",   from: "2019-01", to: "2021-06", confidence: 0.72 },
    { employer: "company b", role: "consultant", from: "2020-03", to: "2022-01", confidence: 0.68 },
  ],
  skills: [
    { skill: "java", acquired_at: "2019-01", evidence: "profile", confidence: 0.55 },
  ],
  education:              [],
  research_domains:       [],
  co_author_count:        0,
  conflict_flags_present: true,
  needs_review:           true,
  erasure_requested:      false,
  legal_basis:            "legitimate_interest",
  retention_expires_at:   "2027-04-01T00:00:00Z",
};

// Fixture C: erasure requested — must be hard-blocked by retrieval agent
const FIXTURE_ERASURE_CONTEXT = {
  entity_id:             "mock-erasure-001",
  graph_snapshot_at:     "2026-04-01T12:02:00Z",

  // ✅ Resume text — won't be used (blocked before reaching verifier)
  resume_text: `
    This record has requested erasure under GDPR.
  `,

  career_timeline:        [],
  skills:                 [],
  education:              [],
  research_domains:       [],
  co_author_count:        0,
  conflict_flags_present: false,
  needs_review:           false,
  erasure_requested:      true,
  legal_basis:            "legitimate_interest",
  retention_expires_at:   "2026-04-01T00:00:00Z",
};

// Fixture D: career report type with a timeline gap
const FIXTURE_GAP_CONTEXT = {
  entity_id:             "mock-gap-001",
  graph_snapshot_at:     "2026-04-01T12:03:00Z",

  // ✅ Resume text — matches graph but has an 18-month gap
  resume_text: `
    Worked at Startup Inc as Founder from 2016 to 2018.
    Worked at BigCorp as Director from 2020 to present.
    Skills: Leadership, Engineering.
    Education: BSc Computer Science, MIT.
  `,

  career_timeline: [
    { employer: "startup inc", role: "founder",  from: "2016-01", to: "2018-12", confidence: 0.80 },
    { employer: "bigcorp",     role: "director", from: "2020-07", to: null,      confidence: 0.85 },
  ],
  skills: [
    { skill: "leadership",  acquired_at: "2016-01", evidence: "profile", confidence: 0.78 },
    { skill: "engineering", acquired_at: "2020-07", evidence: "profile", confidence: 0.82 },
  ],
  education: [
    { institution: "mit", degree: "bsc computer science", from: "2012", to: "2016", confidence: 0.95 },
  ],
  research_domains:       [],
  co_author_count:        2,
  conflict_flags_present: false,
  needs_review:           false,
  erasure_requested:      false,
  legal_basis:            "legitimate_interest",
  retention_expires_at:   "2027-04-01T00:00:00Z",
};

async function seed() {
  console.log("[seed-phase3] Connecting to Kafka...");
  const producer = kafka.producer({ allowAutoTopicCreation: false });
  await producer.connect();

  const fixtures = [
    { label: "HIGH — happy path",       ctx: FIXTURE_HIGH_CONTEXT,     expect: "SYNTHESIS_COMPLETE — trust score HIGH" },
    { label: "CONFLICT — HITL block",   ctx: FIXTURE_CONFLICT_CONTEXT,  expect: "SYNTHESIS_HITL_BLOCK — needs_review=true" },
    { label: "ERASURE — hard block",    ctx: FIXTURE_ERASURE_CONTEXT,   expect: "SYNTHESIS_BLOCKED — erasure_requested=true" },
    { label: "GAP — timeline gap flag", ctx: FIXTURE_GAP_CONTEXT,       expect: "SYNTHESIS_COMPLETE + timeline_gap risk flag" },
  ];

  const messages = fixtures.map(({ ctx }) => ({
    key:   ctx.entity_id,
    value: JSON.stringify(ctx),
  }));

  await producer.send({ topic: TOPICS.GRAPH_CONTEXT, messages });

  console.log(`[seed-phase3] ✓ Published ${messages.length} fixture records to ${TOPICS.GRAPH_CONTEXT}`);
  fixtures.forEach(({ label, expect }) => {
    console.log(`  ${label}`);
    console.log(`    → expect: ${expect}`);
  });

  await producer.disconnect();
}

seed().catch((err) => {
  console.error("[seed-phase3] Failed:", err);
  process.exit(1);
});