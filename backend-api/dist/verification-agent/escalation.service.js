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
exports.EscalationService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const escalation_entity_1 = require("./escalation.entity");
let EscalationService = class EscalationService {
    constructor(repo) {
        this.repo = repo;
    }
    async saveIfNeeded(requirements, report) {
        var _a;
        if (!report.escalate_to_human)
            return;
        await this.repo.save(this.repo.create({
            candidate_email: report.candidate_email,
            requirements,
            escalation_reason: (_a = report.escalation_reason) !== null && _a !== void 0 ? _a : '',
            report: report,
            status: 'PENDING',
        }));
    }
    async listPending() {
        return this.repo.find({
            where: { status: 'PENDING' },
            order: { created_at: 'DESC' },
        });
    }
    async listByCandidateEmail(email) {
        return this.repo.find({
            where: { candidate_email: email },
            order: { created_at: 'DESC' },
        });
    }
    async listAll() {
        return this.repo.find({ order: { created_at: 'DESC' } });
    }
    async resolve(id, note) {
        await this.repo.update(id, { status: 'RESOLVED', resolution_note: note });
        return { ok: true };
    }
    async countPending() {
        return this.repo.count({ where: { status: 'PENDING' } });
    }
};
exports.EscalationService = EscalationService;
exports.EscalationService = EscalationService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(escalation_entity_1.Escalation)),
    __metadata("design:paramtypes", [typeorm_2.Repository])
], EscalationService);
