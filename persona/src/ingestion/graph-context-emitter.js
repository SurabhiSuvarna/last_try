"use strict";

const { v4: uuidv4 } = require("uuid");
const { runQuery } = require("../neo4j/client");
const { publish, TOPICS } = require("../kafka/client");

/**
 * Emit graph context snapshot (EvoKG-aware)
 * Passes resume_text through and extracts skills/education from it
 * so persona-synthesizer has data even before Neo4j is enriched.
 */
async function emitGraphContext(entityId, qualityFlags, resumeText = "", jobDescription = "") {
  const [careerTimeline, skills, education, coAuthorCount] = await Promise.all([
    queryCareerTimeline(entityId),
    querySkills(entityId),
    queryEducation(entityId),
    queryCoAuthorCount(entityId),
  ]);

  // If Neo4j has no skills/education yet, extract from resume_text directly
  const resumeSkills    = skills.length    === 0 ? extractSkillsFromResume(resumeText)    : skills;
  const resumeEducation = education.length === 0 ? extractEducationFromResume(resumeText) : education;
  const resumeCareer    = careerTimeline.length === 0 ? extractCareerFromResume(resumeText) : careerTimeline;

  const payload = {
    message_id:             uuidv4(),
    entity_id:              entityId,
    graph_snapshot_at:      new Date().toISOString(),
    career_timeline:        resumeCareer,
    skills:                 resumeSkills,
    education:              resumeEducation,
    co_author_count:        coAuthorCount,
    conflict_flags_present: qualityFlags?.conflicting_data || false,
    needs_review:           qualityFlags?.needs_review     || false,
    resume_text:            resumeText || "",
    job_description:        jobDescription || "",     // ← ADD THIS
  };

  await publish(TOPICS.GRAPH_CONTEXT, entityId, payload);
  console.log(
    `[graph-context] Emitted context for ${entityId}` +
    ` (resume_text: ${resumeText ? resumeText.length + " chars" : "none"},` +
    ` skills: ${resumeSkills.length}, education: ${resumeEducation.length}, career: ${resumeCareer.length},` +
    ` job_description: ${jobDescription ? jobDescription.length + " chars" : "none"})`
  );
}

// ── Resume extraction helpers ─────────────────────────────────────────────────

function extractSkillsFromResume(resumeText) {
  if (!resumeText) return [];

  const skillKeywords = [
    "python", "javascript", "typescript", "java", "c++", "c#", "go", "rust", "sql",
    "react", "node", "nodejs", "express", "django", "flask", "fastapi", "spring",
    "postgresql", "mysql", "mongodb", "redis", "elasticsearch", "kafka",
    "docker", "kubernetes", "aws", "gcp", "azure", "terraform", "ansible",
    "git", "linux", "bash", "html", "css", "graphql", "rest", "api",
    "machine learning", "deep learning", "tensorflow", "pytorch", "scikit",
    "data science", "nlp", "computer vision", "spark", "hadoop",
    "solidity", "ethereum", "web3", "blockchain", "ipfs",
    "flutter", "react native", "swift", "kotlin", "android", "ios",
    "nestjs", "nextjs", "vue", "angular", "tailwind",
    "c", "r", "matlab", "scala", "php", "ruby", "perl",
    "css", "html", "css3", "html5", "bootstrap", "sass",
    "mysql", "sqlite", "oracle", "nosql", "firebase",
    "jenkins", "github actions", "ci/cd", "devops",
    "data structures", "algorithms", "operating systems", "computer networks", "dbms",
    "gcc", "clang", "cmake", "makefile",
    "deepseek", "groq", "openai", "langchain",
    "web3auth", "evm", "solidity", "coder",
  ];

  const lowerText = resumeText.toLowerCase();
  const found = [];
  const seen = new Set();

  for (const skill of skillKeywords) {
    if (lowerText.includes(skill) && !seen.has(skill)) {
      seen.add(skill);
      found.push({
        skill:       skill,
        acquired_at: null,
        evidence:    "resume_text",
        confidence:  0.75,
      });
    }
  }

  return found;
}

function extractEducationFromResume(resumeText) {
  if (!resumeText) return [];

  const education = [];
  const lines = resumeText.split("\n");

  const eduKeywords = ["university", "college", "institute", "school", "academy", "vidyalaya", "vidyaniketan"];
  const degreeKeywords = ["b.e", "b.tech", "m.tech", "m.e", "b.sc", "m.sc", "phd", "mba", "bca", "mca", "b.com", "m.com"];

  const seen = new Set();
  for (const line of lines) {
    const lower = line.toLowerCase();
    if (eduKeywords.some(k => lower.includes(k))) {
      const institution = line.trim();
      if (!seen.has(institution.toLowerCase()) && institution.length > 3) {
        seen.add(institution.toLowerCase());
        const degree = degreeKeywords.find(d => lower.includes(d)) || null;
        education.push({
          institution: institution,
          degree:      degree ? degree.toUpperCase() : null,
          from:        null,
          to:          null,
          confidence:  0.75,
        });
      }
    }
  }

  return education;
}

function extractCareerFromResume(resumeText) {
  if (!resumeText) return [];

  const career = [];
  const lines = resumeText.split("\n");

  const careerKeywords = [
    "intern", "engineer", "developer", "analyst", "manager", "consultant",
    "architect", "lead", "senior", "junior", "associate", "researcher",
    "scientist", "designer", "product", "project", "coordinator"
  ];

  const seen = new Set();
  for (const line of lines) {
    const lower = line.toLowerCase();
    if (careerKeywords.some(k => lower.includes(k)) && line.trim().length > 5) {
      const employer = line.trim();
      if (!seen.has(employer.toLowerCase())) {
        seen.add(employer.toLowerCase());
        career.push({
          employer:   employer,
          role:       null,
          from:       null,
          to:         null,
          confidence: 0.65,
        });
        if (career.length >= 5) break;
      }
    }
  }

  return career;
}

// ── Neo4j queries ─────────────────────────────────────────────────────────────

async function queryCareerTimeline(entityId) {
  const records = await runQuery(
    `
    MATCH (p:Person {entity_id: $entity_id})-[r:WORKED_AT]->(o:Organization)
    WHERE r.valid_to IS NULL
    RETURN o.name_normalized AS employer,
           r.role_title       AS role,
           r.valid_from       AS from,
           r.valid_to         AS to,
           r.confidence       AS confidence
    ORDER BY r.valid_from ASC
    `,
    { entity_id: entityId }
  );

  return records.map((r) => ({
    employer:   r.get("employer"),
    role:       r.get("role"),
    from:       r.get("from"),
    to:         r.get("to"),
    confidence: r.get("confidence"),
  }));
}

async function querySkills(entityId) {
  const records = await runQuery(
    `
    MATCH (p:Person {entity_id: $entity_id})-[r:HAS_SKILL]->(s:Skill)
    WHERE r.valid_to IS NULL AND r.confidence >= 0.6
    RETURN s.name_normalized AS skill,
           r.acquired_at     AS acquired_at,
           r.evidence        AS evidence,
           r.confidence      AS confidence
    ORDER BY r.confidence DESC
    `,
    { entity_id: entityId }
  );

  return records.map((r) => ({
    skill:       r.get("skill"),
    acquired_at: r.get("acquired_at"),
    evidence:    r.get("evidence"),
    confidence:  r.get("confidence"),
  }));
}

async function queryEducation(entityId) {
  const records = await runQuery(
    `
    MATCH (p:Person {entity_id: $entity_id})-[r:STUDIED_AT]->(o:Organization)
    WHERE r.valid_to IS NULL
    RETURN o.name_normalized AS institution,
           r.degree          AS degree,
           r.valid_from      AS from,
           r.valid_to        AS to,
           r.confidence      AS confidence
    ORDER BY r.valid_from ASC
    `,
    { entity_id: entityId }
  );

  return records.map((r) => ({
    institution: r.get("institution"),
    degree:      r.get("degree"),
    from:        r.get("from"),
    to:          r.get("to"),
    confidence:  r.get("confidence"),
  }));
}

async function queryCoAuthorCount(entityId) {
  const records = await runQuery(
    `
    MATCH (p:Person {entity_id: $entity_id})-[:CO_AUTHORED_WITH]-(c:Person)
    WHERE c.quarantined = false
    RETURN count(DISTINCT c) AS count
    `,
    { entity_id: entityId }
  );

  return records[0]?.get("count")?.toNumber() || 0;
}

module.exports = { emitGraphContext };
