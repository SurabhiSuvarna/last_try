"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ExplanationAgentService = void 0;
const common_1 = require("@nestjs/common");
let ExplanationAgentService = class ExplanationAgentService {
    async explain(metadata, presentation) {
        const highlights = presentation.highlights || [];
        const suppressed = presentation.suppressed || [];
        const severity = presentation.severity || "warning";
        const type = (metadata.type || metadata.category || "").toLowerCase();
        let score = 50;
        if (highlights.includes("Recipient Identity Present"))
            score += 25;
        if (highlights.includes("Institution Verified") ||
            highlights.includes("Employer Verified") ||
            highlights.includes("Company Verified") ||
            highlights.includes("Organizer Verified") ||
            highlights.includes("Authority Verified"))
            score += 25;
        if (suppressed.includes("Institution Not Verified") ||
            suppressed.includes("Employer Not Verified") ||
            suppressed.includes("Company Not Verified") ||
            suppressed.includes("Organizer Not Verified") ||
            suppressed.includes("Authority Not Verified"))
            score -= 20;
        score = Math.max(0, Math.min(100, score));
        const verdict = score > 80 ? "Highly Trustworthy"
            : score > 60 ? "Moderately Trustworthy"
                : "Needs Verification";
        const title = metadata.title || "This certificate";
        const issuer = metadata.issuer || null;
        const recipient = metadata.recipient || null;
        const date = metadata.date || null;
        const issuerLabel = type === "employment" ? "employer"
            : type === "competition" ? "organizer"
                : type === "compliance" ? "authority"
                    : "institution";
        let explanation = "";
        if (severity === "success") {
            explanation = `${title} is considered highly trustworthy.`;
            if (issuer)
                explanation += ` It was issued by ${issuer},`;
            if (recipient)
                explanation += ` awarded to ${recipient}`;
            if (date)
                explanation += ` on ${date}`;
            explanation += ".";
            explanation += ` The issuing ${issuerLabel} has been identified, which confirms the certificate's authenticity.`;
            explanation += ` The recipient's identity is present and traceable.`;
            if (type === "employment" && issuer) {
                explanation += ` Employment details have been verified against the issuing organization.`;
            }
        }
        else if (severity === "warning") {
            explanation = `${title} appears moderately trustworthy.`;
            if (highlights.length > 0)
                explanation += ` The following were confirmed: ${highlights.join(", ")}.`;
            if (suppressed.length > 0)
                explanation += ` However, ${suppressed.join(", ")} could not be fully confirmed, which reduces confidence.`;
        }
        else {
            explanation = `${title} requires additional verification before it can be trusted.`;
            if (suppressed.length > 0)
                explanation += ` The following signals are missing: ${suppressed.join(", ")}.`;
            if (!issuer)
                explanation += ` No issuing ${issuerLabel} was found in the certificate metadata.`;
            if (!recipient)
                explanation += ` The recipient identity could not be determined.`;
            explanation += ` A human verifier should review this certificate before accepting it.`;
        }
        return { trust_score: score, verdict, explanation, primary_message: presentation.primary_message, severity };
    }
};
exports.ExplanationAgentService = ExplanationAgentService;
exports.ExplanationAgentService = ExplanationAgentService = __decorate([
    (0, common_1.Injectable)()
], ExplanationAgentService);
