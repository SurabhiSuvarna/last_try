"use strict";

const { loadPrompt } = require("../utils/prompt-loader");

const GROQ_API_KEY   = process.env.GROQ_API_KEY;
const GROQ_MODEL     = process.env.GROQ_MODEL    || "llama3-70b-8192";
const GROQ_BASE_URL  = process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1";
const LLM_TIMEOUT_MS = parseInt(process.env.LLM_TIMEOUT_MS || "30000", 10);

if (!GROQ_API_KEY) {
  throw new Error("[synthesis-agent] GROQ_API_KEY is not set — add it to config/.env");
}

/**
 * Agent 3 — Synthesis Agent
 * Calls Groq's OpenAI-compatible API.
 * All data passed to Groq is pseudonymized — no raw PII.
 */
async function runSynthesisAgent(reasoningBlocks, contextPackage, confidenceAssessment) {
  const promptDef  = loadPrompt("persona_synthesis_v1");
  const userPrompt = buildUserPrompt(reasoningBlocks, contextPackage, confidenceAssessment);

  console.log(`[synthesis-agent] Calling Groq (model: ${GROQ_MODEL}) for ${contextPackage.entity_id}`);

  const rawResponse = await callGroq(promptDef.system, userPrompt);
  const sections    = parseResponse(rawResponse);

  console.log(`[synthesis-agent] ✓ Synthesis complete for ${contextPackage.entity_id}`);
  return sections;
}

function buildUserPrompt(reasoningBlocks, contextPackage, confidenceAssessment) {
  const flagLines = [];
  if (reasoningBlocks.flags.gaps_in_timeline)    flagLines.push("⚠ Unexplained employment gaps detected.");
  if (reasoningBlocks.flags.conflicting_claims)  flagLines.push("⚠ Conflicting claims exist in the source data.");
  if (reasoningBlocks.flags.low_confidence_data) flagLines.push("⚠ Some data points have confidence below 0.60.");

  const flagsSection = flagLines.length > 0
    ? `DATA FLAGS:\n${flagLines.join("\n")}`
    : "DATA FLAGS: None.";

  return [
    "CANDIDATE CONTEXT:",
    "",
    reasoningBlocks.career_narrative,
    "",
    reasoningBlocks.skill_trajectory,
    "",
    reasoningBlocks.institution_graph,
    "",
    reasoningBlocks.research_footprint,
    "",
    flagsSection,
    "",
    "CONFIDENCE ASSESSMENT INPUT:",
    `  Overall:           ${confidenceAssessment.overall}`,
    `  Data completeness: ${confidenceAssessment.data_completeness}`,
    `  Source diversity:  ${confidenceAssessment.source_diversity}`,
    "",
    `Report type requested: ${contextPackage.report_type}`,
    "",
    "Generate the vetting report now, following the output format exactly.",
  ].join("\n");
}

async function callGroq(systemPrompt, userPrompt) {
  const url  = `${GROQ_BASE_URL}/chat/completions`;
  const body = {
    model:       GROQ_MODEL,
    temperature: 0.1,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user",   content: userPrompt   },
    ],
  };

  const controller = new AbortController();
  const timeout    = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);

  let response;
  try {
    response = await fetch(url, {
      method:  "POST",
      headers: {
        "Content-Type":  "application/json",
        "Authorization": `Bearer ${GROQ_API_KEY}`,
      },
      body:   JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    if (err.name === "AbortError") {
      throw new Error(`[synthesis-agent] Groq timed out after ${LLM_TIMEOUT_MS}ms`);
    }
    throw new Error(`[synthesis-agent] Groq fetch failed: ${err.message}`);
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    const text = await response.text().catch(() => "(no body)");
    throw new Error(`[synthesis-agent] Groq HTTP ${response.status}: ${text}`);
  }

  const data    = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error("[synthesis-agent] Groq response missing choices[0].message.content");

  return content;
}

function parseResponse(rawText) {
  const extract = (heading) => {
    const re = new RegExp(`##\\s+${heading}\\s*\\n([\\s\\S]*?)(?=##|$)`, "i");
    const m  = rawText.match(re);
    return m ? m[1].trim() : null;
  };

  return {
    career_summary:   extract("Career Summary"),
    skills_summary:   extract("Skills Summary"),
    research_summary: extract("Research Summary"),
  };
}

module.exports = { runSynthesisAgent };