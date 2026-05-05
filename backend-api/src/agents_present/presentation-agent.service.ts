import { Injectable } from "@nestjs/common";
import Groq from "groq-sdk";

export interface PresentationSignal {
  label: string;
  status: "verified" | "unverified";
  severity: "critical" | "moderate" | "info";
  color: "green" | "yellow" | "red";
}

export interface CertificateRelevance {
  title: string;
  relevance_score: number;
  market_demand: "high" | "medium" | "low";
  reason: string;
}

export interface MarketInsight {
  certificate_relevance: CertificateRelevance[];
  suited_roles: string[];
  missing_trending_skills: string[];
  market_positioning: string;
}

export interface PresentationResult {
  // ── Verification signals (existing) ───────────────────────────────────────
  highlights: string[];
  suppressed: string[];
  signals: PresentationSignal[];
  severity: "success" | "warning" | "critical";
  primary_message: string;

  // ── Market relevance (new) ────────────────────────────────────────────────
  market_insight?: MarketInsight | null;
}

@Injectable()
export class PresentationAgentService {

  // ── Part 1: Certificate Verification ──────────────────────────────────────
  // Checks if issuer and recipient are present and classifies signals
  // with color, severity, and status for the frontend to render.

  async present(metadata: any): Promise<PresentationResult> {
    const highlights: string[] = [];
    const suppressed: string[] = [];
    const signals: PresentationSignal[] = [];
    const type = (metadata.type || metadata.category || "").toLowerCase();

    // Recipient identity — applies to all types
    if (metadata.recipient) {
      highlights.push("Recipient Identity Present");
      signals.push({ label: "Recipient Identity Present", status: "verified", severity: "info", color: "green" });
    } else {
      suppressed.push("Recipient Identity Missing");
      signals.push({ label: "Recipient Identity Missing", status: "unverified", severity: "critical", color: "red" });
    }

    // Type-specific institution signal
    if (type === "employment") {
      if (metadata.issuer) {
        highlights.push("Employer Verified");
        highlights.push("Company Verified");
        signals.push({ label: "Employer Verified", status: "verified", severity: "info", color: "green" });
        signals.push({ label: "Company Verified", status: "verified", severity: "info", color: "green" });
      } else {
        suppressed.push("Employer Not Verified");
        suppressed.push("Company Not Verified");
        signals.push({ label: "Employer Not Verified", status: "unverified", severity: "critical", color: "red" });
        signals.push({ label: "Company Not Verified", status: "unverified", severity: "moderate", color: "yellow" });
      }
    } else if (type === "competition") {
      if (metadata.issuer) {
        highlights.push("Organizer Verified");
        signals.push({ label: "Organizer Verified", status: "verified", severity: "info", color: "green" });
      } else {
        suppressed.push("Organizer Not Verified");
        signals.push({ label: "Organizer Not Verified", status: "unverified", severity: "moderate", color: "yellow" });
      }
    } else if (type === "compliance") {
      if (metadata.issuer) {
        highlights.push("Authority Verified");
        signals.push({ label: "Authority Verified", status: "verified", severity: "info", color: "green" });
      } else {
        suppressed.push("Authority Not Verified");
        signals.push({ label: "Authority Not Verified", status: "unverified", severity: "critical", color: "red" });
      }
    } else {
      // education, skill, unknown
      if (metadata.issuer) {
        highlights.push("Institution Verified");
        signals.push({ label: "Institution Verified", status: "verified", severity: "info", color: "green" });
      } else {
        suppressed.push("Institution Not Verified");
        signals.push({ label: "Institution Not Verified", status: "unverified", severity: "critical", color: "red" });
      }
    }

    // Overall severity
    const criticalCount = signals.filter(s => s.severity === "critical" && s.status === "unverified").length;
    const severity = criticalCount > 0 ? "critical" : suppressed.length > 0 ? "warning" : "success";

    // Primary message for verifier
    const primary_message =
      severity === "success"
        ? "All key signals verified. This certificate appears credible."
        : severity === "warning"
        ? "Some signals could not be confirmed. Review carefully before accepting."
        : "Critical signals are missing. This certificate requires verification before it can be trusted.";

    // Sort — verified first, then by severity
    signals.sort((a, b) => {
      if (a.status === "verified" && b.status !== "verified") return -1;
      if (a.status !== "verified" && b.status === "verified") return 1;
      const order = { critical: 0, moderate: 1, info: 2 };
      return order[a.severity] - order[b.severity];
    });

    return { highlights, suppressed, signals, severity, primary_message };
  }

  // ── Part 2: Market Relevance ───────────────────────────────────────────────
  // Takes all of a user's certificates and asks Groq to evaluate them
  // against current job market trends. Returns relevance scores, suited
  // roles, missing trending skills, and overall market positioning.

  async getMarketInsight(certificates: Array<{
    title: string;
    type?: string;
    description?: string;
    issuer?: string;
    category?: string;
  }>): Promise<MarketInsight | null> {

    if (!process.env.GROQ_API_KEY) {
      console.warn("[PresentationAgent] GROQ_API_KEY not set, skipping market insight");
      return null;
    }

    if (!certificates || certificates.length === 0) {
      return null;
    }

    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

    const normalized = certificates.map(c => ({
      title: c.title || "",
      type: c.type || c.category || "",
      description: c.description || "",
      issuer: c.issuer || "",
    }));

    const prompt = `
You are a career market analyst with up-to-date knowledge of tech job trends in 2025.

Based on the certificates below, provide a market relevance analysis.

Return ONLY valid JSON with no markdown, no explanation, no extra text.

{
  "certificate_relevance": [
    {
      "title": "exact certificate title from input",
      "relevance_score": 85,
      "market_demand": "high",
      "reason": "one sentence explaining why this skill is or is not in demand"
    }
  ],
  "suited_roles": [
    "Role 1",
    "Role 2",
    "Role 3"
  ],
  "missing_trending_skills": [
    "Trending skill 1 they don't have",
    "Trending skill 2 they don't have",
    "Trending skill 3 they don't have"
  ],
  "market_positioning": "One sentence on how competitive this person is in today's job market"
}

Rules:
- relevance_score must be 0-100
- market_demand must be exactly "high", "medium", or "low"
- suited_roles must be real current job titles
- missing_trending_skills must be specific skills/technologies trending in 2025
- Do NOT invent certificates not in the input
- Base everything on current market trends

Certificate data:
${JSON.stringify(normalized, null, 2)}
`.trim();

    try {
      const completion = await groq.chat.completions.create({
        model: "llama-3.1-8b-instant",
        temperature: 0.3,
        messages: [{ role: "user", content: prompt }],
      });

      const output = completion.choices?.[0]?.message?.content || "";

      const cleaned = output
        .replace(/```json/g, "")
        .replace(/```/g, "")
        .trim();

      const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        console.warn("[PresentationAgent] No JSON found in Groq market insight response");
        return null;
      }

      const parsed: MarketInsight = JSON.parse(jsonMatch[0]);

      // Validate structure
      if (
        !Array.isArray(parsed.certificate_relevance) ||
        !Array.isArray(parsed.suited_roles) ||
        !Array.isArray(parsed.missing_trending_skills) ||
        typeof parsed.market_positioning !== "string"
      ) {
        console.warn("[PresentationAgent] Market insight response has unexpected shape");
        return null;
      }

      return parsed;

    } catch (e: any) {
      const isRateLimited = String(e?.message || "").includes("rate_limit_exceeded") || e?.status === 429;
      if (isRateLimited) {
        console.warn("[PresentationAgent] Groq rate-limited on market insight call");
        return null;
      }
      console.error("[PresentationAgent] Market insight Groq error:", e);
      return null;
    }
  }
}