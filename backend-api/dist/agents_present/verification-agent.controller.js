"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.VerificationAgentController = void 0;
const common_1 = require("@nestjs/common");
const certificate_aggregation_service_1 = require("./certificate-aggregation.service");
const validation_discovery_service_1 = require("./validation-discovery.service");
const presentation_agent_service_1 = require("./presentation-agent.service");
const explanation_agent_service_1 = require("./explanation-agent.service");
let VerificationAgentController = class VerificationAgentController {
    constructor(aggregation, validationDiscovery, presentationAgent, explanationAgent) {
        this.aggregation = aggregation;
        this.validationDiscovery = validationDiscovery;
        this.presentationAgent = presentationAgent;
        this.explanationAgent = explanationAgent;
    }
    async analyze(id) {
        const cert = await this.aggregation.getCertificate(id);
        if (!cert) {
            return {
                certificate_id: id,
                title: "Unknown Certificate",
                issuer: null,
                recipient: null,
                type: "unknown",
                required_validations: [],
                highlights: [],
                suppressed: ["Recipient Identity Missing", "Institution Not Verified"],
                signals: [
                    { label: "Recipient Identity Missing", status: "unverified", severity: "critical", color: "red" },
                    { label: "Institution Not Verified", status: "unverified", severity: "critical", color: "red" },
                ],
                severity: "critical",
                primary_message: "Certificate metadata could not be found.",
                explanation: {
                    trust_score: 30,
                    verdict: "Needs Verification",
                    explanation: "This certificate could not be analyzed because its metadata was not found in the system.",
                    severity: "critical",
                    primary_message: "Certificate metadata could not be found.",
                },
            };
        }
        const metadata = cert.metadata;
        const discovery = await this.validationDiscovery.discoverValidations(metadata);
        const enrichedMetadata = { ...metadata, type: discovery.certificate_type };
        const presentation = await this.presentationAgent.present(enrichedMetadata);
        const explanation = await this.explanationAgent.explain(enrichedMetadata, presentation);
        return {
            certificate_id: cert.asset_id,
            title: metadata.title,
            issuer: metadata.issuer,
            recipient: metadata.recipient,
            type: discovery.certificate_type,
            required_validations: discovery.required_validations,
            highlights: presentation.highlights,
            suppressed: presentation.suppressed,
            signals: presentation.signals,
            severity: presentation.severity,
            primary_message: presentation.primary_message,
            explanation,
        };
    }
    async getMarketInsight(body) {
        var _a;
        if (!((_a = body === null || body === void 0 ? void 0 : body.certificates) === null || _a === void 0 ? void 0 : _a.length)) {
            return { market_insight: null };
        }
        const market_insight = await this.presentationAgent.getMarketInsight(body.certificates);
        return { market_insight };
    }
};
exports.VerificationAgentController = VerificationAgentController;
__decorate([
    (0, common_1.Get)("analyze/:id"),
    __param(0, (0, common_1.Param)("id")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], VerificationAgentController.prototype, "analyze", null);
__decorate([
    (0, common_1.Post)("market-insight"),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], VerificationAgentController.prototype, "getMarketInsight", null);
exports.VerificationAgentController = VerificationAgentController = __decorate([
    (0, common_1.Controller)("agents"),
    __metadata("design:paramtypes", [certificate_aggregation_service_1.CertificateAggregationService,
        validation_discovery_service_1.ValidationDiscoveryService,
        presentation_agent_service_1.PresentationAgentService,
        explanation_agent_service_1.ExplanationAgentService])
], VerificationAgentController);
