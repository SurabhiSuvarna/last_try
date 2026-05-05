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
const verification_agent_service_1 = require("./verification-agent.service");
const escalation_service_1 = require("./escalation.service");
let VerificationAgentController = class VerificationAgentController {
    constructor(agentService, escalationService) {
        this.agentService = agentService;
        this.escalationService = escalationService;
    }
    async analyzeByEmail(body) {
        if (!body.candidate_email || !body.requirements) {
            return { error: 'candidate_email and requirements are required' };
        }
        return this.agentService.analyzeByEmail(body.candidate_email, body.requirements);
    }
    async escalate(body) {
        if (!body.candidate_email || !body.requirements || !body.report) {
            return { error: 'candidate_email, requirements and report are required' };
        }
        await this.escalationService.saveIfNeeded(body.requirements, body.report);
        return { ok: true };
    }
    async analyzeById(id) {
        return this.agentService.analyzeById(id);
    }
    async getCandidateEmails() {
        return this.agentService.getCandidateEmails();
    }
    async listEscalations(email) {
        if (email) {
            return this.escalationService.listByCandidateEmail(email);
        }
        return this.escalationService.listPending();
    }
    async escalationCount() {
        return { count: await this.escalationService.countPending() };
    }
    async resolveEscalation(id, body) {
        var _a;
        return this.escalationService.resolve(id, (_a = body.note) !== null && _a !== void 0 ? _a : '');
    }
};
exports.VerificationAgentController = VerificationAgentController;
__decorate([
    (0, common_1.Post)('analyze'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], VerificationAgentController.prototype, "analyzeByEmail", null);
__decorate([
    (0, common_1.Post)('escalate'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], VerificationAgentController.prototype, "escalate", null);
__decorate([
    (0, common_1.Post)(':id/analyze'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], VerificationAgentController.prototype, "analyzeById", null);
__decorate([
    (0, common_1.Get)('candidates'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], VerificationAgentController.prototype, "getCandidateEmails", null);
__decorate([
    (0, common_1.Get)('escalations'),
    __param(0, (0, common_1.Query)('email')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], VerificationAgentController.prototype, "listEscalations", null);
__decorate([
    (0, common_1.Get)('escalations/count'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], VerificationAgentController.prototype, "escalationCount", null);
__decorate([
    (0, common_1.Post)('escalations/:id/resolve'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], VerificationAgentController.prototype, "resolveEscalation", null);
exports.VerificationAgentController = VerificationAgentController = __decorate([
    (0, common_1.Controller)('verification-agent'),
    __metadata("design:paramtypes", [verification_agent_service_1.VerificationAgentService,
        escalation_service_1.EscalationService])
], VerificationAgentController);
