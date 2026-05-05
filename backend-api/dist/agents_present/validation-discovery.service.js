"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var ValidationDiscoveryService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ValidationDiscoveryService = void 0;
const common_1 = require("@nestjs/common");
const groq_sdk_1 = require("groq-sdk");
const crypto = require("crypto");
let ValidationDiscoveryService = ValidationDiscoveryService_1 = class ValidationDiscoveryService {
    constructor() {
        this.logger = new common_1.Logger(ValidationDiscoveryService_1.name);
        this.cache = new Map();
        this.cacheTtlMs = 5 * 60 * 1000;
        this.VALIDATION_RULES = {
            education: ["Institution Verification", "Identity Verification"],
            employment: [
                "Company Verification",
                "Employer Verification",
                "Identity Verification",
            ],
            skill: ["Institution Verification", "Identity Verification"],
            compliance: [
                "Authority Verification",
                "Expiration Check",
                "Identity Verification",
                "Issuer Existence",
            ],
            competition: [
                "Organizer Verification",
                "Identity Verification",
            ],
            unknown: ["Issuer Existence", "Identity Verification"],
        };
    }
    stableKey(metadata) {
        const raw = JSON.stringify(metadata !== null && metadata !== void 0 ? metadata : {});
        return crypto.createHash("sha256").update(raw).digest("hex");
    }
    classifyCertificateType(text, issuer) {
        const patterns = {
            education: [
                /degree/,
                /university/,
                /college/,
                /school/,
                /transcript/,
                /diploma/,
                /btech/,
                /\bbe\b/,
                /msc/,
                /bsc/,
            ],
            employment: [
                /internship/,
                /intern\b/,
                /completion/,
                /employment/,
                /experience/,
                /developer/,
                /engineer/,
                /company/,
                /employee/,
                /designation/,
                /role/,
                /position/,
                /full stack/,
                /employer/,
            ],
            skill: [
                /course/,
                /bootcamp/,
                /certification/,
                /skill/,
                /assessment/,
                /training/,
                /problem solving/,
            ],
            compliance: [
                /licen[sc]e/,
                /permit/,
                /compliance/,
                /authority/,
                /regulatory/,
                /government/,
                /certified/,
                /driving/,
            ],
            competition: [
                /award/,
                /competition/,
                /winner/,
                /rank/,
                /contest/,
                /hackathon/,
            ],
        };
        const scores = {
            education: 0,
            employment: 0,
            skill: 0,
            compliance: 0,
            competition: 0,
        };
        for (const [type, regexes] of Object.entries(patterns)) {
            for (const regex of regexes) {
                if (regex.test(text)) {
                    scores[type]++;
                }
            }
        }
        const best = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
        if (best[1] === 0) {
            return issuer ? "skill" : "unknown";
        }
        return best[0];
    }
    fallback(metadata) {
        const m = metadata || {};
        const title = m.title || m.name || "";
        const issuer = m.issuer ||
            m.issuerName ||
            m.issuer_name ||
            m.issued_by ||
            m.issuedBy ||
            m.issuing_authority ||
            m.issuingAuthority ||
            m.organization ||
            m.organisation ||
            m.institution ||
            m.institute ||
            "";
        const recipient = m.recipient || m.recipientId || m.recipient_email || "";
        const date = m.date || m.issued_at || m.issued_on || m.issue_date || "";
        const description = m.description || "";
        const detailsText = Array.isArray(m.certificateDetails)
            ? m.certificateDetails
                .map((d) => `${(d === null || d === void 0 ? void 0 : d.label) || ""} ${(d === null || d === void 0 ? void 0 : d.value) || ""}`)
                .join(" ")
            : Array.isArray(m.details)
                ? m.details
                    .map((d) => `${(d === null || d === void 0 ? void 0 : d.label) || ""} ${(d === null || d === void 0 ? void 0 : d.value) || ""}`)
                    .join(" ")
                : "";
        const text = `${title} ${m.category || ""} ${description} ${detailsText}`.toLowerCase();
        const certificate_type = this.classifyCertificateType(text, issuer);
        return {
            certificate_type,
            required_validations: this.VALIDATION_RULES[certificate_type] || this.VALIDATION_RULES["unknown"],
            normalized: { title, issuer, recipient, date, description },
        };
    }
    async discoverValidations(metadata) {
        var _a, _b, _c;
        const key = this.stableKey(metadata);
        const now = Date.now();
        const cached = this.cache.get(key);
        if (cached && now - cached.at < this.cacheTtlMs) {
            return cached.value;
        }
        const groqMode = (process.env.GROQ_MODE || "auto").toLowerCase();
        if (groqMode === "off") {
            const fb = this.fallback(metadata);
            this.cache.set(key, { at: now, value: fb });
            return fb;
        }
        this.logger.log("--- Starting Validation Discovery ---");
        this.logger.debug("Received Metadata:", JSON.stringify(metadata));
        if (groqMode === "auto") {
            const m = metadata || {};
            const hasTitle = !!(m.title || m.name);
            const hasRecipient = !!(m.recipient ||
                m.recipientId ||
                m.recipient_email);
            const hasIssuer = !!(m.issuer ||
                m.issuerName ||
                m.issuer_name ||
                m.organization ||
                m.organisation ||
                m.institution ||
                m.institute ||
                m.issuing_authority ||
                m.issuingAuthority ||
                m.issued_by ||
                m.issuedBy);
            if (hasTitle && hasRecipient && hasIssuer) {
                const fb = this.fallback(metadata);
                this.cache.set(key, { at: now, value: fb });
                return fb;
            }
        }
        if (!process.env.GROQ_API_KEY) {
            this.logger.error("GROQ_API_KEY is not set. Cannot perform AI discovery.");
            const fb = this.fallback(metadata);
            this.cache.set(key, { at: now, value: fb });
            return fb;
        }
        const groq = new groq_sdk_1.default({ apiKey: process.env.GROQ_API_KEY });
        const prompt = `
You are a credential verification expert.

Analyze the certificate metadata and determine:

1. certificate_type: Must be one of: [education, skill, employment, compliance, competition]
2. normalized_fields (title, issuer, recipient, date, description)

Guidelines for certificate_type:
- education: University degrees, school diplomas, transcripts.
- employment: Experience letters, salary slips, work certificates.
- skill: Online courses, technical certifications, bootcamps.
- compliance: Licenses, permits, professional certifications (e.g., CPA, PE).
- competition: Awards, contest certificates, sports achievements.

Certificate metadata:
${JSON.stringify(metadata)}

Return ONLY JSON:

{
  "certificate_type": "",
  "normalized_fields": {
    "title": "",
    "issuer": "",
    "recipient": "",
    "date": "",
    "description": ""
  }
}
`;
        let completion;
        try {
            completion = await groq.chat.completions.create({
                model: "llama-3.1-8b-instant",
                temperature: 0,
                messages: [{ role: "user", content: prompt }],
            });
        }
        catch (e) {
            const msg = (e === null || e === void 0 ? void 0 : e.message) || "";
            const isRateLimited = String(msg).includes("rate_limit_exceeded") || (e === null || e === void 0 ? void 0 : e.status) === 429;
            if (isRateLimited) {
                this.logger.warn("[ValidationDiscovery] Groq rate-limited; using fallback extraction.");
                const fb = this.fallback(metadata);
                this.cache.set(key, { at: now, value: fb });
                return fb;
            }
            throw e;
        }
        const output = ((_c = (_b = (_a = completion.choices) === null || _a === void 0 ? void 0 : _a[0]) === null || _b === void 0 ? void 0 : _b.message) === null || _c === void 0 ? void 0 : _c.content) || "{}";
        this.logger.debug("Raw AI Response:", output);
        try {
            const cleaned = output
                .replace(/```json/g, "")
                .replace(/```/g, "")
                .trim();
            const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
            if (!jsonMatch) {
                this.logger.warn("No valid JSON object found in AI response.");
                const fb = this.fallback(metadata);
                this.cache.set(key, { at: now, value: fb });
                return fb;
            }
            const parsed = JSON.parse(jsonMatch[0]);
            this.logger.debug("Parsed AI JSON:", JSON.stringify(parsed));
            const fb = this.fallback(metadata);
            let type = (parsed.certificate_type || "").toLowerCase();
            if (!type || type === "unknown") {
                type = fb.certificate_type;
            }
            const rules = this.VALIDATION_RULES[type] || this.VALIDATION_RULES["unknown"];
            const normalized = {
                ...(fb.normalized || {}),
                ...(parsed.normalized_fields || {}),
            };
            const result = {
                certificate_type: type,
                required_validations: rules,
                normalized,
            };
            this.cache.set(key, { at: now, value: result });
            return result;
        }
        catch (parseError) {
            this.logger.warn("[ValidationDiscovery] Failed to parse Groq JSON response:", parseError);
            const fb = this.fallback(metadata);
            this.cache.set(key, { at: now, value: fb });
            return fb;
        }
    }
};
exports.ValidationDiscoveryService = ValidationDiscoveryService;
exports.ValidationDiscoveryService = ValidationDiscoveryService = ValidationDiscoveryService_1 = __decorate([
    (0, common_1.Injectable)()
], ValidationDiscoveryService);
