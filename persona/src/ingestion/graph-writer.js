"use strict";

const { runQuery } = require("../neo4j/client");

// ── Temporal Interval ─────────────────────────

async function createTemporalInterval(from, to) {
  const result = await runQuery(
    `
    CREATE (t:TemporalInterval {
      interval_id: randomUUID(),
      valid_from: $from,
      valid_to: $to,
      recorded_at: datetime()
    })
    RETURN t.interval_id AS id
    `,
    { from, to }
  );

  return result[0]?.get("id");
}

// ── Main Entry ─────────────────────────

async function ingestGoldenRecord(payload) {
  await upsertPerson(payload);
  await upsertAliases(payload);
  await upsertLocations(payload);
  await upsertOrganizations(payload);
  await upsertEducation(payload);
  await upsertSkillsFromDomains(payload);
  await upsertSkillsFromSkillsArray(payload);
  await upsertFromResumeText(payload); 
  await upsertCoAuthorLinks(payload);
}

// ── Person ─────────────────────────

async function upsertPerson(payload) {
  await runQuery(
    `
    MERGE (p:Person {entity_id: $entity_id})
    SET p.confidence_score = $confidence_score,
        p.updated_at = $now
    `,
    {
      entity_id: payload.entity_id,
      confidence_score: payload.confidence_score,
      now: new Date().toISOString(),
    }
  );
}

// ── Alias ─────────────────────────

async function upsertAliases(payload) {
  for (const alias of (payload.aliases || [])) {
    await runQuery(
      `
      MERGE (a:Alias {value_hash: $value, type: $type})

      WITH a
      MATCH (p:Person {entity_id: $entity_id})

      MERGE (p)-[r:HAS_ALIAS]->(a)
      SET r.confidence = $confidence,
          r.recorded_at = datetime()
      `,
      {
        entity_id: payload.entity_id,
        value: alias.value,
        type: alias.type,
        confidence: alias.confidence,
      }
    );
  }
}

// ── Location ─────────────────────────

async function upsertLocations(payload) {
  for (const loc of (payload.attributes.locations || [])) {
    const [city, country] = parseLocation(loc);
    const intervalId = await createTemporalInterval(payload.resolved_at, null);

    await runQuery(
      `
      MERGE (l:Location {city: $city, country: $country})
      WITH l

      MATCH (p:Person {entity_id: $entity_id})
      MATCH (t:TemporalInterval {interval_id: $interval_id})

      MERGE (p)-[r:LOCATED_IN]->(l)
      SET r.valid_from = $valid_from,
          r.valid_to = null,
          r.confidence = $confidence,
          r.recorded_at = datetime()

      MERGE (p)-[:HAS_INTERVAL]->(t)
      MERGE (t)-[:INTERVAL_FOR]->(l)
      `,
      {
        entity_id: payload.entity_id,
        city,
        country,
        valid_from: payload.resolved_at,
        confidence: payload.confidence_score,
        interval_id: intervalId,
      }
    );
  }
}

// ── Organization (WORKED_AT) ─────────────────────────

async function upsertOrganizations(payload) {
  for (const inst of (payload.attributes.institutions || [])) {
    const name = inst.toLowerCase().trim();
    const intervalId = await createTemporalInterval(payload.resolved_at, null);

    await runQuery(
      `
      MERGE (o:Organization {name_normalized: $name})
      WITH o

      MATCH (p:Person {entity_id: $entity_id})
      MATCH (t:TemporalInterval {interval_id: $interval_id})

      MERGE (p)-[r:WORKED_AT]->(o)
      SET r.valid_from = $valid_from,
          r.valid_to = null,
          r.confidence = $confidence,
          r.recorded_at = datetime()

      MERGE (p)-[:HAS_INTERVAL]->(t)
      MERGE (t)-[:INTERVAL_FOR]->(o)
      `,
      {
        entity_id: payload.entity_id,
        name,
        valid_from: payload.resolved_at,
        confidence: payload.confidence_score,
        interval_id: intervalId,
      }
    );
  }
}

// ── Education (STUDIED_AT) ─────────────────────────

async function upsertEducation(payload) {
  for (const inst of (payload.attributes.education || [])) {
    const name = (inst.institution || inst).toLowerCase().trim();
    const degree = (inst.degree || null);
    const intervalId = await createTemporalInterval(
      inst.start_year || payload.resolved_at,
      inst.end_year || null
    );

    await runQuery(
      `
      MERGE (o:Organization {name_normalized: $name})
      WITH o

      MATCH (p:Person {entity_id: $entity_id})
      MATCH (t:TemporalInterval {interval_id: $interval_id})

      MERGE (p)-[r:STUDIED_AT]->(o)
      SET r.degree = $degree,
          r.valid_from = $valid_from,
          r.valid_to = $valid_to,
          r.confidence = $confidence,
          r.recorded_at = datetime()

      MERGE (p)-[:HAS_INTERVAL]->(t)
      MERGE (t)-[:INTERVAL_FOR]->(o)
      `,
      {
        entity_id: payload.entity_id,
        name,
        degree,
        valid_from: inst.start_year || payload.resolved_at,
        valid_to: inst.end_year || null,
        confidence: payload.confidence_score,
        interval_id: intervalId,
      }
    );
  }
}

// ── Skills from research_domains (academic sources) ──────────────────────────

async function upsertSkillsFromDomains(payload) {
  for (const domain of (payload.attributes.research_domains || [])) {
    const name = domain.toLowerCase().trim();
    if (!name) continue;
    await upsertOneSkill(payload, name);
  }
}

// ── Skills from skills array (software / resume sources) ─────────────────────
// Handles both plain strings ["python", "sql"] and objects [{name: "python"}]

async function upsertSkillsFromSkillsArray(payload) {
  for (const skill of (payload.attributes.skills || [])) {
    const name = (typeof skill === "string" ? skill : skill.name || "")
      .toLowerCase()
      .trim();
    if (!name) continue;
    await upsertOneSkill(payload, name);
  }
}

// ── Shared skill upsert ───────────────────────────────────────────────────────

async function upsertOneSkill(payload, name) {
  const intervalId = await createTemporalInterval(payload.resolved_at, null);

  await runQuery(
    `
    MERGE (s:Skill {name_normalized: $name})
    WITH s

    MATCH (p:Person {entity_id: $entity_id})
    MATCH (t:TemporalInterval {interval_id: $interval_id})

    MERGE (p)-[r:HAS_SKILL]->(s)
    SET r.valid_from = $valid_from,
        r.valid_to = null,
        r.confidence = $confidence,
        r.recorded_at = datetime()

    MERGE (p)-[:HAS_INTERVAL]->(t)
    MERGE (t)-[:INTERVAL_FOR]->(s)
    `,
    {
      entity_id: payload.entity_id,
      name,
      valid_from: payload.resolved_at,
      confidence: payload.confidence_score,
      interval_id: intervalId,
    }
  );
}

// ── Co-author ─────────────────────────

async function upsertCoAuthorLinks(payload) {
  for (const id of (payload.attributes.co_authors || [])) {
    await runQuery(
      `
      MATCH (p:Person {entity_id: $entity_id})
      MATCH (c:Person {entity_id: $co_author_id})

      MERGE (p)-[r:CO_AUTHORED_WITH]->(c)
      SET r.confidence = $confidence,
          r.recorded_at = datetime()
      `,
      {
        entity_id: payload.entity_id,
        co_author_id: id,
        confidence: payload.confidence_score,
      }
    );
  }
}

// ── Helper ─────────────────────────

function parseLocation(loc) {
  const parts = loc.split(",").map(s => s.trim());
  return [parts[0] || loc, parts[1] || "unknown"];
}

async function upsertFromResumeText(payload) {
  const resumeText = payload.resume_text || "";
  if (!resumeText) return;

  const skillKeywords = [
    "python", "javascript", "typescript", "java", "c++", "go", "rust", "sql",
    "react", "nodejs", "express", "django", "flask", "fastapi",
    "postgresql", "mysql", "mongodb", "redis", "kafka", "docker", "kubernetes",
    "aws", "gcp", "azure", "git", "linux", "html", "css",
    "tensorflow", "pytorch", "solidity", "ethereum", "web3", "blockchain",
    "flutter", "swift", "kotlin", "nestjs", "nextjs", "vue", "angular",
    "c", "matlab", "scala", "php", "html5", "css3", "firebase",
    "data structures", "algorithms", "operating systems", "computer networks", "dbms",
    "gcc", "clang", "web3auth", "evm", "ipfs",
  ];

  const lowerText = resumeText.toLowerCase();
  const seen = new Set();
  for (const skill of skillKeywords) {
    if (lowerText.includes(skill) && !seen.has(skill)) {
      seen.add(skill);
      await upsertOneSkill(payload, skill);
    }
  }

  const lines = resumeText.split("\n");
  const eduKeywords = ["university", "college", "institute", "school", "academy", "vidyalaya", "vidyaniketan"];
  const degreeKeywords = ["b.e", "b.tech", "m.tech", "b.sc", "m.sc", "phd", "mba", "bca", "mca"];
  const seenEdu = new Set();

  for (const line of lines) {
    const lower = line.toLowerCase();
    if (eduKeywords.some(k => lower.includes(k))) {
      const institution = line.trim().toLowerCase();
      if (!seenEdu.has(institution) && institution.length > 3) {
        seenEdu.add(institution);
        const degree = degreeKeywords.find(d => lower.includes(d)) || null;
        const intervalId = await createTemporalInterval(payload.resolved_at, null);
        await runQuery(
          `
          MERGE (o:Organization {name_normalized: $name})
          WITH o
          MATCH (p:Person {entity_id: $entity_id})
          MATCH (t:TemporalInterval {interval_id: $interval_id})
          MERGE (p)-[r:STUDIED_AT]->(o)
          SET r.degree = $degree,
              r.valid_from = $valid_from,
              r.valid_to = null,
              r.confidence = $confidence,
              r.recorded_at = datetime()
          MERGE (p)-[:HAS_INTERVAL]->(t)
          MERGE (t)-[:INTERVAL_FOR]->(o)
          `,
          {
            entity_id: payload.entity_id,
            name: institution,
            degree: degree ? degree.toUpperCase() : null,
            valid_from: payload.resolved_at,
            confidence: payload.confidence_score,
            interval_id: intervalId,
          }
        );
      }
    }
  }
}
module.exports = { ingestGoldenRecord };