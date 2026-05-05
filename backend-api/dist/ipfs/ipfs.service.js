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
exports.IpfsService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const axios_1 = require("axios");
const FormData = require("form-data");
const typeorm_2 = require("typeorm");
const asset_entity_1 = require("../assets/asset.entity");
const crypto_1 = require("crypto");
const mailer_service_1 = require("../certificate-requests/mailer.service");
let IpfsService = class IpfsService {
    constructor(assetRepo, mailer) {
        this.assetRepo = assetRepo;
        this.mailer = mailer;
        this.pinataJwt = process.env.PINATA_JWT;
        this.gateway = process.env.PINATA_GATEWAY || 'https://gateway.pinata.cloud/ipfs';
    }
    async getFromIpfs(cid) {
        try {
            const res = await axios_1.default.get(`${this.gateway}/${cid}`, {
                responseType: 'arraybuffer',
            });
            return Buffer.from(res.data);
        }
        catch (err) {
            console.error('Pinata fetch error:', (err === null || err === void 0 ? void 0 : err.message) || err);
            throw new common_1.InternalServerErrorException(`Failed to fetch from Pinata: ${(err === null || err === void 0 ? void 0 : err.message) || err}`);
        }
    }
    generateShareToken() {
        return (0, crypto_1.randomBytes)(32).toString('hex');
    }
    async uploadToIpfs(buffer, filename = 'file.bin') {
        try {
            if (!this.pinataJwt) {
                throw new Error('PINATA_JWT not set in environment');
            }
            const form = new FormData();
            form.append('file', buffer, { filename });
            const res = await axios_1.default.post('https://api.pinata.cloud/pinning/pinFileToIPFS', form, {
                headers: {
                    ...form.getHeaders(),
                    Authorization: `Bearer ${this.pinataJwt}`,
                },
                maxBodyLength: Infinity,
            });
            return res.data.IpfsHash;
        }
        catch (err) {
            console.error('Pinata upload error:', (err === null || err === void 0 ? void 0 : err.message) || err);
            throw new common_1.InternalServerErrorException(`Pinata upload failed: ${(err === null || err === void 0 ? void 0 : err.message) || err}`);
        }
    }
    async storeEncryptedAsset(params) {
        var _a, _b, _c, _d, _e, _f;
        try {
            const cid = await this.uploadToIpfs(params.buffer, params.title);
            if (params.asset_id) {
                const existing = await this.assetRepo.findOne({
                    where: { asset_id: params.asset_id },
                });
                if (!existing)
                    throw new common_1.InternalServerErrorException('Asset not found');
                existing.encrypted_cid = cid;
                if (params.content_hash)
                    existing.content_hash = params.content_hash;
                if (params.wrapped_key)
                    existing.wrapped_key = params.wrapped_key;
                if (params.recipient_email)
                    existing.recipient_email = params.recipient_email;
                if (params.request_id)
                    existing.request_id = params.request_id;
                return await this.assetRepo.save(existing);
            }
            const shareToken = this.generateShareToken();
            const asset = this.assetRepo.create({
                owner_id: params.owner_id,
                title: params.title,
                type: (_a = params.type) !== null && _a !== void 0 ? _a : null,
                encrypted_cid: cid,
                content_hash: (_b = params.content_hash) !== null && _b !== void 0 ? _b : null,
                assigned_nominee_id: (_c = params.assigned_nominee_id) !== null && _c !== void 0 ? _c : null,
                share_token: shareToken,
                wrapped_key: (_d = params.wrapped_key) !== null && _d !== void 0 ? _d : null,
                recipient_email: (_e = params.recipient_email) !== null && _e !== void 0 ? _e : null,
                request_id: (_f = params.request_id) !== null && _f !== void 0 ? _f : null,
            });
            const savedAsset = await this.assetRepo.save(asset);
            if (params.recipient_email &&
                !params.recipient_email.endsWith('@wallet.certisure') &&
                params.recipient_email.includes('@') &&
                !params.skip_ready_email) {
                const appUrl = process.env.APP_URL || 'http://localhost:5173';
                const certLink = `${appUrl}/view/${savedAsset.share_token}`;
                console.log('[storeEncryptedAsset] Sending certificate email to:', params.recipient_email);
                console.log('[storeEncryptedAsset] Certificate link:', certLink);
                try {
                    await this.mailer.send(params.recipient_email, 'Your Certificate is Ready — Certisure', `
              <div style="font-family: sans-serif; max-width: 600px;">
                <h2>Your Certificate is Ready 🎉</h2>
                <p>Hello,</p>
                <p>Your certificate <strong>${params.title}</strong> has been issued and is ready to view.</p>
                <p style="margin: 24px 0;">
                  <a href="${certLink}"
                     style="display:inline-block;padding:12px 28px;background:#6366f1;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;border-radius:8px;">
                    View Certificate →
                  </a>
                </p>
                <p style="font-size:12px;color:#9ca3af;">
                  If the button doesn't work, copy and paste this link:<br/>
                  <a href="${certLink}" style="color:#6366f1;">${certLink}</a>
                </p>
              </div>
            `);
                }
                catch (mailErr) {
                    console.error('[storeEncryptedAsset] Failed to send certificate email:', mailErr);
                }
            }
            else if (params.skip_ready_email) {
                console.log('[storeEncryptedAsset] Skipping ready email — non-issuer verification upload');
            }
            return savedAsset;
        }
        catch (err) {
            console.error('Store encrypted asset error:', err);
            throw new common_1.InternalServerErrorException('Failed to store encrypted asset');
        }
    }
    async checkConnection() {
        try {
            if (!this.pinataJwt) {
                return { connected: false, error: 'PINATA_JWT not set' };
            }
            const res = await axios_1.default.get('https://api.pinata.cloud/data/testAuthentication', { headers: { Authorization: `Bearer ${this.pinataJwt}` } });
            return { connected: true, message: res.data.message };
        }
        catch (err) {
            return { connected: false, error: (err === null || err === void 0 ? void 0 : err.message) || 'Pinata connection failed' };
        }
    }
};
exports.IpfsService = IpfsService;
exports.IpfsService = IpfsService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(asset_entity_1.Asset)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        mailer_service_1.MailerService])
], IpfsService);
