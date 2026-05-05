"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PresentationAgentService = void 0;
const common_1 = require("@nestjs/common");
const groq_sdk_1 = require("groq-sdk");
let PresentationAgentService = class PresentationAgentService {
    async present(metadata) {
        const highlights = [];
        const suppressed = [];
        const signals = [];
        const type = (metadata.type || metadata.category || "").toLowerCase();
        if (metadata.recipient) {
            highlights.push("Recipient Identity Present");
            signals.push({ label: "Recipient Identity Present", status: "verified", severity: "info", color: "green" });
        }
        else {
            suppressed.push("Recipient Identity Missing");
            signals.push({ label: "Recipient Identity Missing", status: "unverified", severity: "critical", color: "red" });
        }
        if (type === "employment") {
            if (metadata.issuer) {
                highlights.push("Employer Verified");
                highlights.push("Company Verified");
                signals.push({ label: "Employer Verified", status: "verified", severity: "info", color: "green" });
                signals.push({ label: "Company Verified", status: "verified", severity: "info", color: "green" });
            }
            else {
                suppressed.push("Employer Not Verified");
                suppressed.push("Company Not Verified");
                signals.push({ label: "Employer Not Verified", status: "unverified", severity: "critical", color: "red" });
                signals.push({ label: "Company Not Verified", status: "unverified", severity: "moderate", color: "yellow" });
            }
        }
        else if (type === "competition") {
            if (metadata.issuer) {
                highlights.push("Organizer Verified");
                signals.push({ label: "Organizer Verified", status: "verified", severity: "info", color: "green" });
            }
            else {
                suppressed.push("Organizer Not Verified");
                signals.push({ label: "Organizer Not Verified", status: "unverified", severity: "moderate", color: "yellow" });
            }
        }
        else if (type === "compliance") {
            if (metadata.issuer) {
                highlights.push("Authority Verified");
                signals.push({ label: "Authority Verified", status: "verified", severity: "info", color: "green" });
            }
            else {
                suppressed.push("Authority Not Verified");
                signals.push({ label: "Authority Not Verified", status: "unverified", severity: "critical", color: "red" });
            }
        }
        else {
            if (metadata.issuer) {
                highlights.push("Institution Verified");
                signals.push({ label: "Institution Verified", status: "verified", severity: "info", color: "green" });
            }
            else {
                suppressed.push("Institution Not Verified");
                signals.push({ label: "Institution Not Verified", status: "unverified", severity: "critical", color: "red" });
            }
        }
        const criticalCount = signals.filter(s => s.severity === "critical" && s.status === "unverified").length;
        const severity = criticalCount > 0 ? "critical" : suppressed.length > 0 ? "warning" : "success";
        const primary_message = severity === "success"
            ? "All key signals verified. This certificate appears credible."
            : severity === "warning"
                ? "Some signals could not be confirmed. Review carefully before accepting."
                : "Critical signals are missing. This certificate requires verification before it can be trusted.";
        signals.sort((a, b) => {
            if (a.status === "verified" && b.status !== "verified")
                return -1;
            if (a.status !== "verified" && b.status === "verified")
                return 1;
            const order = { critical: 0, moderate: 1, info: 2 };
            return order[a.severity] - order[b.severity];
        });
        return { highlights, suppressed, signals, severity, primary_message };
    }
    async getMarketInsight(certificates) {
        var _a, _b, _c;
        if (!process.env.GROQ_API_KEY) {
            console.warn("[PresentationAgent] GROQ_API_KEY not set, skipping market insight");
            return null;
        }
        if (!certificates || certificates.length === 0) {
            return null;
        }
        const groq = new groq_sdk_1.default({ apiKey: process.env.GROQ_API_KEY });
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
            const output = ((_c = (_b = (_a = completion.choices) === null || _a === void 0 ? void 0 : _a[0]) === null || _b === void 0 ? void 0 : _b.message) === null || _c === void 0 ? void 0 : _c.content) || "";
            const cleaned = output
                .replace(/```json/g, "")
                .replace(/```/g, "")
                .trim();
            const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
            if (!jsonMatch) {
                console.warn("[PresentationAgent] No JSON found in Groq market insight response");
                return null;
            }
            const parsed = JSON.parse(jsonMatch[0]);
            if (!Array.isArray(parsed.certificate_relevance) ||
                !Array.isArray(parsed.suited_roles) ||
                !Array.isArray(parsed.missing_trending_skills) ||
                typeof parsed.market_positioning !== "string") {
                console.warn("[PresentationAgent] Market insight response has unexpected shape");
                return null;
            }
            return parsed;
        }
        catch (e) {
            const isRateLimited = String((e === null || e === void 0 ? void 0 : e.message) || "").includes("rate_limit_exceeded") || (e === null || e === void 0 ? void 0 : e.status) === 429;
            if (isRateLimited) {
                console.warn("[PresentationAgent] Groq rate-limited on market insight call");
                return null;
            }
            console.error("[PresentationAgent] Market insight Groq error:", e);
            return null;
        }
    }
};
exports.PresentationAgentService = PresentationAgentService;
exports.PresentationAgentService = PresentationAgentService = __decorate([
    (0, common_1.Injectable)()
], PresentationAgentService);
