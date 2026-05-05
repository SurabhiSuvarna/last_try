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
exports.AiSummaryController = void 0;
const common_1 = require("@nestjs/common");
const ai_summary_service_1 = require("./ai-summary.service");
let AiSummaryController = class AiSummaryController {
    constructor(service) {
        this.service = service;
    }
    async testCertificates(email, wallet) {
        return this.service.getCertificates(email, wallet);
    }
    async orgInsights() {
        return this.service.getOrganizationInsights();
    }
    async get(email, wallet) {
        var _a;
        const existing = await this.service.getByEmailOrWallet(email, wallet);
        return {
            summary: (_a = existing === null || existing === void 0 ? void 0 : existing.summary) !== null && _a !== void 0 ? _a : null,
            email,
            wallet_address: wallet,
        };
    }
    async save(body) {
        if (!body.summary)
            throw new common_1.BadRequestException("summary required");
        return this.service.saveSummary(body);
    }
    async generate(body) {
        if (!body.email && !body.wallet)
            throw new common_1.BadRequestException("email or wallet required");
        const summary = await this.service.generateSummaryFromCertificates(body.email, body.wallet);
        const saved = await this.service.getByEmailOrWallet(body.email, body.wallet);
        return saved !== null && saved !== void 0 ? saved : { summary };
    }
};
exports.AiSummaryController = AiSummaryController;
__decorate([
    (0, common_1.Get)("certs"),
    __param(0, (0, common_1.Query)("email")),
    __param(1, (0, common_1.Query)("wallet")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], AiSummaryController.prototype, "testCertificates", null);
__decorate([
    (0, common_1.Get)("org-insights"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AiSummaryController.prototype, "orgInsights", null);
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Query)("email")),
    __param(1, (0, common_1.Query)("wallet")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], AiSummaryController.prototype, "get", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AiSummaryController.prototype, "save", null);
__decorate([
    (0, common_1.Post)("generate"),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AiSummaryController.prototype, "generate", null);
exports.AiSummaryController = AiSummaryController = __decorate([
    (0, common_1.Controller)("ai/summary"),
    __metadata("design:paramtypes", [ai_summary_service_1.AiSummaryService])
], AiSummaryController);
