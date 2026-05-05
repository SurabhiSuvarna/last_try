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
exports.CertificateRequestController = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const certificate_request_service_1 = require("./certificate-request.service");
const create_request_dto_1 = require("./dto/create-request.dto");
const user_entity_1 = require("../users/user.entity");
let CertificateRequestController = class CertificateRequestController {
    constructor(service, userRepo) {
        this.service = service;
        this.userRepo = userRepo;
    }
    async getHolderWallet(email) {
        if (!email)
            throw new common_1.BadRequestException('email is required');
        const user = await this.userRepo.findOne({ where: { email } });
        if (!user)
            throw new common_1.BadRequestException('User not found');
        return { wallet_address: user.wallet_address };
    }
    async create(dto) {
        if (!dto.issuer_email || !dto.requester_email || !dto.requester_fullname || !dto.description) {
            throw new common_1.BadRequestException('issuer_email, requester_fullname, requester_email, description are required');
        }
        return await this.service.create(dto);
    }
    async list(issuerEmail, requesterEmail) {
        if (issuerEmail)
            return await this.service.listByIssuerEmail(issuerEmail);
        if (requesterEmail)
            return await this.service.listByRequesterEmail(requesterEmail);
        throw new common_1.BadRequestException('issuer_email or requester_email query param is required');
    }
    async update(id, body) {
        if (!body.status && typeof body.description !== 'string') {
            throw new common_1.BadRequestException('status or description required');
        }
        const updated = await this.service.update(id, body);
        if (!updated)
            throw new common_1.BadRequestException('Request not found');
        return updated;
    }
    async remove(id) {
        const ok = await this.service.remove(id);
        if (!ok)
            throw new common_1.BadRequestException('Request not found');
        return { deleted: true };
    }
};
exports.CertificateRequestController = CertificateRequestController;
__decorate([
    (0, common_1.Get)('holder-wallet'),
    __param(0, (0, common_1.Query)('email')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], CertificateRequestController.prototype, "getHolderWallet", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_request_dto_1.CreateRequestDto]),
    __metadata("design:returntype", Promise)
], CertificateRequestController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Query)('issuer_email')),
    __param(1, (0, common_1.Query)('requester_email')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], CertificateRequestController.prototype, "list", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], CertificateRequestController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], CertificateRequestController.prototype, "remove", null);
exports.CertificateRequestController = CertificateRequestController = __decorate([
    (0, common_1.Controller)('requests'),
    __param(1, (0, typeorm_1.InjectRepository)(user_entity_1.User)),
    __metadata("design:paramtypes", [certificate_request_service_1.CertificateRequestService,
        typeorm_2.Repository])
], CertificateRequestController);
