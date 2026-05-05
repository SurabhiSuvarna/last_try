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
exports.CertificateRequestService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const certificate_request_entity_1 = require("./certificate-request.entity");
const mailer_service_1 = require("./mailer.service");
const user_entity_1 = require("../users/user.entity");
let CertificateRequestService = class CertificateRequestService {
    constructor(reqRepo, userRepo, mailer) {
        this.reqRepo = reqRepo;
        this.userRepo = userRepo;
        this.mailer = mailer;
    }
    async create(dto) {
        var _a;
        let requesterEmail = dto.requester_email;
        if (requesterEmail.endsWith('@wallet.certisure')) {
            const walletAddress = requesterEmail.replace('@wallet.certisure', '');
            const user = await this.userRepo.findOne({
                where: { wallet_address: walletAddress }
            });
            if ((user === null || user === void 0 ? void 0 : user.email) && !user.email.endsWith('@wallet.certisure')) {
                requesterEmail = user.email;
            }
        }
        const record = this.reqRepo.create({
            requester_fullname: dto.requester_fullname,
            requester_email: requesterEmail,
            issuer_email: dto.issuer_email,
            description: dto.description,
            asset_id: (_a = dto.asset_id) !== null && _a !== void 0 ? _a : null,
            status: 'PENDING',
        });
        return await this.reqRepo.save(record);
    }
    async listByIssuerEmail(issuerEmail) {
        return this.reqRepo.find({
            where: { issuer_email: issuerEmail },
            order: { created_at: 'DESC' },
        });
    }
    async listByRequesterEmail(requesterEmail) {
        return this.reqRepo.find({
            where: { requester_email: requesterEmail },
            order: { created_at: 'DESC' },
        });
    }
    async update(requestId, data) {
        const record = await this.reqRepo.findOne({ where: { request_id: requestId } });
        if (!record)
            return null;
        if (data.status)
            record.status = data.status;
        if (typeof data.description === 'string')
            record.description = data.description;
        const saved = await this.reqRepo.save(record);
        if (data.status === 'APPROVED') {
            await this.mailer.send(saved.requester_email, 'Your Certificate Request was Approved — Certisure', `
          <div style="font-family: sans-serif; max-width: 600px;">
            <h2>Certificate Request Approved ✅</h2>
            <p>Hello ${saved.requester_fullname},</p>
            <p>Your certificate request has been <strong>approved</strong> by the issuer.</p>
            <p>They will issue the certificate shortly. You will receive another email when it's ready.</p>
          </div>
        `);
        }
        else if (data.status === 'REJECTED') {
            await this.mailer.send(saved.requester_email, 'Your Certificate Request was Rejected — Certisure', `
          <div style="font-family: sans-serif; max-width: 600px;">
            <h2>Certificate Request Rejected ❌</h2>
            <p>Hello ${saved.requester_fullname},</p>
            <p>Unfortunately, your certificate request has been <strong>rejected</strong> by the issuer.</p>
            <p><strong>Description:</strong> ${saved.description}</p>
          </div>
        `);
        }
        return saved;
    }
    async remove(requestId) {
        const record = await this.reqRepo.findOne({ where: { request_id: requestId } });
        if (!record)
            return false;
        await this.reqRepo.remove(record);
        return true;
    }
};
exports.CertificateRequestService = CertificateRequestService;
exports.CertificateRequestService = CertificateRequestService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(certificate_request_entity_1.CertificateRequest)),
    __param(1, (0, typeorm_1.InjectRepository)(user_entity_1.User)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        mailer_service_1.MailerService])
], CertificateRequestService);
