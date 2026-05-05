"use strict";

const GROQ_API_KEY  = process.env.GROQ_API_KEY;
const GROQ_MODEL    = process.env.GROQ_MODEL    || "llama3-70b-8192";
const GROQ_BASE_URL = process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1";

/**
 * Agent 2.5 — Resume Verifier Agent
 *
 * Extracts structured claims (employers, skills, education) from raw resume
 * text using Groq, then verifies each claim against what the Neo4j knowledge
 * graph found via OSINT sources.
 *
 * Returns a trust score and per-claim verification results.
 */
async function runResumeVerifierAgent(resumeText, contextPackage) {
  const entityId = contextPackage.entity_id;

  // ── Guard: no resume text ─────────────────────────────────────────────────
  if (!resumeText || resumeText.trim() === "") {
    console.warn(`[resume-verifier] No resume text for ${entityId} — skipping verification`);
    return {
      resume_claims: { employers: [], skills: [], education: [] },
      verification: {
        total_claims: 0,
        verified:     0,
        unverified:   0,
        trust_score:  null,
        verdict:      "NO RESUME PROVIDED",
        claims:       [],
      },
    };
  }

  // ── Guard: no Groq key ────────────────────────────────────────────────────
  if (!GROQ_API_KEY) {
    console.error("[resume-verifier] GROQ_API_KEY is not set — add it to config/.env");
    return {
      resume_claims: { employers: [], skills: [], education: [] },
      verification: {
        total_claims: 0,
        verified:     0,
        unverified:   0,
        trust_score:  null,
        verdict:      "CONFIG ERROR — GROQ_API_KEY missing",
        claims:       [],
      },
    };
  }

  console.log(`[resume-verifier] Extracting claims from resume for ${entityId}`);

  // ── Step 1: Extract structured claims from resume via Groq ────────────────
  const claims = await extractClaimsFromResume(resumeText);

  console.log(
    `[resume-verifier] Extracted ${claims.employers.length} employers, ` +
    `${claims.skills.length} skills, ${claims.education.length} education records`
  );

  // ── Step 2: Verify extracted claims against Neo4j graph context ───────────
  const verification = verifyClaims(claims, contextPackage);

  console.log(
    `[resume-verifier] Trust score for ${entityId}: ` +
    `${verification.trust_score} ` +
    `(${verification.verified} verified, ${verification.unverified} unverified)`
  );

  return { resume_claims: claims, verification };
}

// ── Extract claims from resume text using Groq ────────────────────────────────

async function extractClaimsFromResume(resumeText) {
  const systemPrompt = `You are a resume parser. Extract structured information from the resume text provided.
Respond ONLY with a valid JSON object — no explanation, no markdown, no backticks.

Output format:
{
  "employers": ["company name 1", "company name 2"],
  "skills": ["skill 1", "skill 2"],
  "education": ["institution name 1", "institution name 2"]
}

Rules:
- All values must be lowercase
- Only include what is explicitly stated in the resume
- If a field has no data, return an empty array []`;

  const rawResponse = await callGroq(
    systemPrompt,
    `Extract employers, skills, and education from this resume:\n\n${resumeText}`
  );

  try {
    const clean = rawResponse.replace(/```json|```/g, "").trim();
    return JSON.parse(clean);
  } catch (err) {
    console.error("[resume-verifier] Failed to parse Groq response:", rawResponse);
    return { employers: [], skills: [], education: [] };
  }
}

// ── Verify claims against Neo4j graph context ─────────────────────────────────

function verifyClaims(claims, contextPackage) {
  const results = [];

  // Graph data — what OSINT found and wrote to Neo4j
  const graphEmployers = (contextPackage.career_timeline || [])
    .map(e => (e.employer || "").toLowerCase())
    .filter(Boolean);

  const graphSkills = (contextPackage.skills || [])
    .map(s => (s.skill || s.name || s.name_normalized || "").toLowerCase())
    .filter(Boolean);

  const graphEducation = (contextPackage.education || [])
    .map(e => (e.institution || e.name || e.name_normalized || "").toLowerCase())
    .filter(Boolean);

  // ── Verify employers ──────────────────────────────────────────────────────
  for (const employer of (claims.employers || [])) {
    const norm     = employer.toLowerCase();
    const verified = graphEmployers.some(g => g.includes(norm) || norm.includes(g));
    results.push({
      claim_type: "employment",
      value:      employer,
      verified,
      status:     verified ? "✅ VERIFIED" : "❌ UNVERIFIED",
      source:     "OSINT_GRAPH",
    });
  }

  // ── Verify skills ─────────────────────────────────────────────────────────
  for (const skill of (claims.skills || [])) {
    const norm     = skill.toLowerCase();
    const verified = graphSkills.some(g => g.includes(norm) || norm.includes(g));
    results.push({
      claim_type: "skill",
      value:      skill,
      verified,
      status:     verified ? "✅ VERIFIED" : "❌ UNVERIFIED",
      source:     "OSINT_GRAPH",
    });
  }

  // ── Verify education ──────────────────────────────────────────────────────
  for (const institution of (claims.education || [])) {
    const norm     = institution.toLowerCase();
    const verified = graphEducation.some(g => g.includes(norm) || norm.includes(g));
    results.push({
      claim_type: "education",
      value:      institution,
      verified,
      status:     verified ? "✅ VERIFIED" : "❌ UNVERIFIED",
      source:     "OSINT_GRAPH",
    });
  }

  const verifiedCount   = results.filter(r => r.verified).length;
  const unverifiedCount = results.filter(r => !r.verified).length;
  const trustScore      = results.length
    ? parseFloat((verifiedCount / results.length).toFixed(2))
    : 0;

  return {
    total_claims: results.length,
    verified:     verifiedCount,
    unverified:   unverifiedCount,
    trust_score:  trustScore,
    verdict:      trustScore >= 0.75 ? "HIGH TRUST"
                : trustScore >= 0.50 ? "MEDIUM TRUST"
                : "LOW TRUST — manual review recommended",
    claims:       results,
  };
}

// ── Groq API call ─────────────────────────────────────────────────────────────

async function callGroq(systemPrompt, userPrompt) {
  const response = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
    method:  "POST",
    headers: {
      "Content-Type":  "application/json",
      "Authorization": `Bearer ${GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model:       GROQ_MODEL,
      temperature: 0,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user",   content: userPrompt   },
      ],
    }),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "(no body)");
    throw new Error(`[resume-verifier] Groq HTTP ${response.status}: ${text}`);
  }

  const data    = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error("[resume-verifier] Groq response missing content");

  return content;
}

module.exports = { runResumeVerifierAgent };