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
exports.VerificationService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const verification_entity_1 = require("./verification.entity");
const mailer_service_1 = require("../certificate-requests/mailer.service");
let VerificationService = class VerificationService {
    constructor(repo, mailer) {
        this.repo = repo;
        this.mailer = mailer;
    }
    async create(dto) {
        var _a, _b;
        const v = this.repo.create({
            request_id: (_a = dto.request_id) !== null && _a !== void 0 ? _a : null,
            asset_id: (_b = dto.asset_id) !== null && _b !== void 0 ? _b : null,
            issuer_email: dto.issuer_email,
            requester_email: dto.requester_email,
            status: 'SENT',
        });
        const saved = await this.repo.save(v);
        await this.mailer.send(saved.issuer_email, 'Certificate Verification Request — Certisure', `
      <div style="font-family: sans-serif; max-width: 600px;">
        <h2>New Verification Request 🔍</h2>
        <p>Hello,</p>
        <p><strong>${saved.requester_email}</strong> has requested you to verify their certificate on Certisure.</p>
        <p>Please log in to your issuer dashboard to review and approve or reject the request.</p>
        <p style="margin: 24px 0;">
          <a href="${process.env.APP_URL || 'http://localhost:5173'}/issuer/dashboard"
             style="display:inline-block;padding:12px 28px;background:#6366f1;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;border-radius:8px;">
            Go to Dashboard →
          </a>
        </p>
      </div>
    `);
        return saved;
    }
    async listByIssuerEmail(issuerEmail) {
        return this.repo.find({
            where: { issuer_email: issuerEmail },
            order: { created_at: 'DESC' },
        });
    }
    async listByRequesterEmail(requesterEmail) {
        return this.repo.find({
            where: { requester_email: requesterEmail },
            order: { created_at: 'DESC' },
        });
    }
    async updateStatus(id, status) {
        const v = await this.repo.findOne({ where: { verification_id: id } });
        if (!v)
            return null;
        v.status = status;
        const saved = await this.repo.save(v);
        if (status === 'VERIFIED') {
            await this.mailer.send(saved.requester_email, 'Certificate Verified — Certisure', `
      <div style="font-family: sans-serif; max-width: 600px;">
        <h2>Certificate Verified ✅</h2>
        <p>Hello,</p>
        <p>Your certificate has been <strong>verified</strong> by the issuer on Certisure.</p>
      </div>
    `);
        }
        else if (status === 'REJECTED') {
            await this.mailer.send(saved.requester_email, 'Certificate Verification Rejected — Certisure', `
          <div style="font-family: sans-serif; max-width: 600px;">
            <h2>Verification Rejected ❌</h2>
            <p>Hello,</p>
            <p>Your certificate verification request has been <strong>rejected</strong> by the issuer.</p>
          </div>
        `);
        }
        return saved;
    }
    async markViewed(id) {
        const v = await this.repo.findOne({ where: { verification_id: id } });
        if (!v)
            return null;
        v.status = v.status === 'SENT' ? 'PENDING' : v.status;
        v.updated_at = new Date();
        return await this.repo.save(v);
    }
    async remove(id) {
        const v = await this.repo.findOne({ where: { verification_id: id } });
        if (!v)
            return false;
        await this.repo.remove(v);
        return true;
    }
    async remind(id) {
        const v = await this.repo.findOne({ where: { verification_id: id } });
        if (!v)
            return false;
        await this.mailer.send(v.issuer_email, 'Verification Reminder — Certisure', `
        <div style="font-family: sans-serif; max-width: 600px;">
          <h2>Verification Reminder</h2>
          <p>Hello,</p>
          <p>This is a reminder for a pending certificate <strong>verification</strong> on Certisure.</p>
          <p><strong>Requester:</strong> ${v.requester_email}</p>
        </div>
      `);
        return true;
    }
};
exports.VerificationService = VerificationService;
exports.VerificationService = VerificationService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(verification_entity_1.Verification)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        mailer_service_1.MailerService])
], VerificationService);
