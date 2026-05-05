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
exports.VerificationController = void 0;
const common_1 = require("@nestjs/common");
const verification_service_1 = require("./verification.service");
const create_verification_dto_1 = require("./dto/create-verification.dto");
let VerificationController = class VerificationController {
    constructor(service) {
        this.service = service;
    }
    async create(dto) {
        if (!dto.issuer_email || !dto.requester_email) {
            throw new common_1.BadRequestException('issuer_email and requester_email are required');
        }
        return await this.service.create(dto);
    }
    async list(issuerEmail, requesterEmail) {
        if (issuerEmail)
            return await this.service.listByIssuerEmail(issuerEmail);
        if (requesterEmail)
            return await this.service.listByRequesterEmail(requesterEmail);
        throw new common_1.BadRequestException('issuer_email or requester_email is required');
    }
    async update(id, body) {
        if (!body.status)
            throw new common_1.BadRequestException('status is required');
        const updated = await this.service.updateStatus(id, body.status);
        if (!updated)
            throw new common_1.BadRequestException('Verification not found');
        return updated;
    }
    async markViewed(id) {
        const updated = await this.service.markViewed(id);
        if (!updated)
            throw new common_1.BadRequestException('Verification not found');
        return updated;
    }
    async remove(id) {
        const ok = await this.service.remove(id);
        if (!ok)
            throw new common_1.BadRequestException('Verification not found');
        return { deleted: true };
    }
    async remind(id) {
        const ok = await this.service.remind(id);
        if (!ok)
            throw new common_1.BadRequestException('Verification not found');
        return { reminded: true };
    }
};
exports.VerificationController = VerificationController;
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_verification_dto_1.CreateVerificationDto]),
    __metadata("design:returntype", Promise)
], VerificationController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Query)('issuer_email')),
    __param(1, (0, common_1.Query)('requester_email')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], VerificationController.prototype, "list", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], VerificationController.prototype, "update", null);
__decorate([
    (0, common_1.Post)(':id/view'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], VerificationController.prototype, "markViewed", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], VerificationController.prototype, "remove", null);
__decorate([
    (0, common_1.Post)(':id/remind'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], VerificationController.prototype, "remind", null);
exports.VerificationController = VerificationController = __decorate([
    (0, common_1.Controller)('verifications'),
    __metadata("design:paramtypes", [verification_service_1.VerificationService])
], VerificationController);
