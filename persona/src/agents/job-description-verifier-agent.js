"use strict";

const GROQ_API_KEY  = process.env.GROQ_API_KEY;
const GROQ_MODEL    = process.env.GROQ_MODEL    || "llama3-70b-8192";
const GROQ_BASE_URL = process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1";

/**
 * Agent 2.5 — Job Description Verifier Agent
 *
 * Verifies that the candidate's OSINT-derived claims (skills, employers,
 * education) satisfy the requirements extracted from the job description.
 *
 * Replaces the old resume-only verifier. Now claims are checked against
 * the job description, not just compared to the graph in isolation.
 */
async function runJobDescriptionVerifierAgent(resumeText, contextPackage, jobDescription) {
  const entityId = contextPackage.entity_id;

  if (!GROQ_API_KEY) {
    console.error("[jd-verifier] GROQ_API_KEY is not set");
    return _emptyResult("CONFIG ERROR — GROQ_API_KEY missing");
  }

  // Extract requirements from the job description
  const requirements = jobDescription
    ? await extractRequirementsFromJD(jobDescription)
    : [];

  // Extract claims from resume text (if available)
  const resumeClaims = resumeText?.trim()
    ? await extractClaimsFromResume(resumeText)
    : { employers: [], skills: [], education: [] };

  console.log(
    `[jd-verifier] ${entityId}: ` +
    `${requirements.length} JD requirements, ` +
    `${resumeClaims.skills.length} resume skills, ` +
    `${(contextPackage.skills || []).length} OSINT skills`
  );

  // Merge skills from resume + OSINT graph for verification
  const allCandidateSkills = _mergeSkills(resumeClaims, contextPackage);

  // Verify each JD requirement against candidate's merged profile
  const verification = requirements.length > 0
    ? await verifyAgainstJD(requirements, allCandidateSkills, contextPackage, entityId)
    : _fallbackToGraphVerification(resumeClaims, contextPackage);

  return { resume_claims: resumeClaims, requirements, verification };
}

// ── Extract requirements from job description ──────────────────────────────

async function extractRequirementsFromJD(jobDescription) {
  const systemPrompt = `You are a job requirements extractor.
Extract specific, checkable requirements from the job description.
Respond ONLY with a valid JSON array of strings — no explanation, no markdown.

Example output:
["Python programming", "Java certificate", "Bachelor degree in Computer Science", "3 years experience"]

Rules:
- Extract only what is explicitly required (not "nice to have")
- Keep each requirement concise and specific
- Include certificates, degrees, skills, tools, experience levels
- If nothing clear, return []`;

  const raw = await callGroq(
    systemPrompt,
    `Extract requirements from this job description:\n\n${jobDescription}`
  );

  try {
    const clean = raw.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(clean);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    console.warn("[jd-verifier] Could not parse JD requirements from Groq response");
    return [];
  }
}

// ── Extract claims from resume ─────────────────────────────────────────────

async function extractClaimsFromResume(resumeText) {
  const systemPrompt = `You are a resume parser. Extract structured information.
Respond ONLY with a valid JSON object — no explanation, no markdown.

Output format:
{
  "employers": ["company name 1"],
  "skills": ["skill 1", "skill 2"],
  "education": ["institution name 1"]
}

Rules:
- All values must be lowercase
- Only include what is explicitly stated
- Empty array [] if nothing found`;

  const raw = await callGroq(
    systemPrompt,
    `Extract employers, skills, and education from this resume:\n\n${resumeText}`
  );

  try {
    const clean = raw.replace(/```json|```/g, "").trim();
    return JSON.parse(clean);
  } catch {
    return { employers: [], skills: [], education: [] };
  }
}

// ── Merge skills from resume + OSINT graph ─────────────────────────────────

function _mergeSkills(resumeClaims, contextPackage) {
  const osintSkills = (contextPackage.skills || [])
    .map(s => (s.skill || s.name || s.name_normalized || "").toLowerCase())
    .filter(Boolean);

  const osintEmployers = (contextPackage.career_timeline || [])
    .map(e => (e.employer || "").toLowerCase())
    .filter(Boolean);

  const osintEducation = (contextPackage.education || [])
    .map(e => (e.institution || e.name || e.name_normalized || "").toLowerCase())
    .filter(Boolean);

  return {
    skills: [...new Set([...resumeClaims.skills, ...osintSkills])],
    employers: [...new Set([...resumeClaims.employers, ...osintEmployers])],
    education: [...new Set([...resumeClaims.education, ...osintEducation])],
  };
}

// ── Verify requirements against candidate profile ──────────────────────────

async function verifyAgainstJD(requirements, candidateProfile, contextPackage, entityId) {
  const results = [];

  for (const requirement of requirements) {
    const result = await checkRequirement(requirement, candidateProfile, contextPackage);
    results.push(result);
  }

  const verifiedCount   = results.filter(r => r.verified).length;
  const unverifiedCount = results.length - verifiedCount;
  const trustScore      = results.length
    ? parseFloat((verifiedCount / results.length).toFixed(2))
    : 0;

  console.log(
    `[jd-verifier] ${entityId}: ` +
    `${verifiedCount}/${results.length} JD requirements met, trust=${trustScore}`
  );

  return {
    total_claims: results.length,
    verified:     verifiedCount,
    unverified:   unverifiedCount,
    trust_score:  trustScore,
    verdict: trustScore >= 0.75 ? "HIGH TRUST — meets most requirements"
           : trustScore >= 0.50 ? "MEDIUM TRUST — partially meets requirements"
           : "LOW TRUST — does not meet requirements, manual review recommended",
    claims: results,
  };
}

async function checkRequirement(requirement, candidateProfile, contextPackage) {
  const reqLower = requirement.toLowerCase();

  // Fast path: direct skill match from merged profile
  const directMatch = [
    ...candidateProfile.skills,
    ...candidateProfile.employers,
    ...candidateProfile.education,
  ].find(item => item.length > 2 && (reqLower.includes(item) || item.includes(reqLower)));

  if (directMatch) {
    return {
      claim_type: "jd_requirement",
      value: requirement,
      verified: true,
      status: "✅ VERIFIED",
      source: "PROFILE_MATCH",
      matched_by: directMatch,
    };
  }

  // LLM fallback for nuanced matching (e.g. "3 years experience", "degree in CS")
  const verified = await llmCheckRequirement(requirement, candidateProfile, contextPackage);

  return {
    claim_type: "jd_requirement",
    value: requirement,
    verified,
    status: verified ? "✅ VERIFIED" : "❌ UNVERIFIED",
    source: "LLM_CHECK",
  };
}

async function llmCheckRequirement(requirement, candidateProfile, contextPackage) {
  const profileSummary = [
    `Skills: ${candidateProfile.skills.join(", ") || "none"}`,
    `Employers: ${candidateProfile.employers.join(", ") || "none"}`,
    `Education: ${candidateProfile.education.join(", ") || "none"}`,
    contextPackage.career_timeline?.length
      ? `Career timeline: ${contextPackage.career_timeline.map(e => `${e.employer} (${e.role || ""})`).join(", ")}`
      : "",
  ].filter(Boolean).join("\n");

  const systemPrompt = `You are a strict hiring requirements checker.
Given a candidate profile and a job requirement, decide if the candidate satisfies the requirement.
Return ONLY: {"verified": true} or {"verified": false}
Rules:
- Only return true if the requirement is clearly satisfied
- Do not infer or assume — only use what is in the profile
- For certifications, the exact or equivalent cert must be present
- For experience years, match based on known employment history`;

  try {
    const raw = await callGroq(
      systemPrompt,
      `Requirement: "${requirement}"\n\nCandidate Profile:\n${profileSummary}`
    );
    const clean = raw.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(clean);
    return parsed?.verified === true;
  } catch {
    return false;
  }
}

// ── Fallback when no job description provided ──────────────────────────────

function _fallbackToGraphVerification(resumeClaims, contextPackage) {
  const results = [];

  const graphSkills = (contextPackage.skills || [])
    .map(s => (s.skill || s.name || "").toLowerCase()).filter(Boolean);

  for (const skill of resumeClaims.skills) {
    const norm = skill.toLowerCase();
    const verified = graphSkills.some(g => g.includes(norm) || norm.includes(g));
    results.push({
      claim_type: "skill",
      value: skill,
      verified,
      status: verified ? "✅ VERIFIED" : "❌ UNVERIFIED",
      source: "OSINT_GRAPH",
    });
  }

  const verifiedCount = results.filter(r => r.verified).length;
  const trustScore    = results.length
    ? parseFloat((verifiedCount / results.length).toFixed(2))
    : 0;

  return {
    total_claims: results.length,
    verified:     verifiedCount,
    unverified:   results.length - verifiedCount,
    trust_score:  trustScore,
    verdict:      trustScore >= 0.75 ? "HIGH TRUST"
                : trustScore >= 0.50 ? "MEDIUM TRUST"
                : "LOW TRUST — manual review recommended",
    claims: results,
  };
}

// ── Helpers ────────────────────────────────────────────────────────────────

function _emptyResult(verdict) {
  return {
    resume_claims:  { employers: [], skills: [], education: [] },
    requirements:   [],
    verification: {
      total_claims: 0,
      verified:     0,
      unverified:   0,
      trust_score:  null,
      verdict,
      claims:       [],
    },
  };
}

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
    throw new Error(`[jd-verifier] Groq HTTP ${response.status}: ${text}`);
  }

  const data    = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error("[jd-verifier] Groq response missing content");
  return content;
}

module.exports = { runJobDescriptionVerifierAgent };