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
var OsintIntakeService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.OsintIntakeService = void 0;
const common_1 = require("@nestjs/common");
const axios_1 = require("axios");
const FormData = require("form-data");
const crypto_1 = require("crypto");
const ipfs_service_1 = require("../ipfs/ipfs.service");
let OsintIntakeService = OsintIntakeService_1 = class OsintIntakeService {
    constructor(ipfsService) {
        this.ipfsService = ipfsService;
        this.logger = new common_1.Logger(OsintIntakeService_1.name);
        this.baseUrl = (process.env.OSHINT_API_URL ||
            process.env.OSINT_API_URL ||
            'http://127.0.0.1:8000').replace(/\/+$/, '');
    }
    async ingestCandidateFromSubmission(params) {
        var _a, _b, _c, _d, _e, _f;
        const candidateEmail = ((_a = params.candidateEmail) === null || _a === void 0 ? void 0 : _a.trim().toLowerCase()) || '';
        const candidateName = ((_b = params.candidateName) === null || _b === void 0 ? void 0 : _b.trim()) || '';
        if (!candidateEmail && !candidateName) {
            return { status: 'SKIPPED', reason: 'candidate_email or candidate_name is required' };
        }
        const endpoint = `${this.baseUrl}/resolve_identity_intake`;
        const form = new FormData();
        if (candidateEmail)
            form.append('email', candidateEmail);
        if (candidateName)
            form.append('name', candidateName);
        const shouldSendResume = !!params.asset && this.looksLikeResume(params.asset, params.itemDocType);
        const mode = this.resolveMode(shouldSendResume, candidateEmail, candidateName);
        if (shouldSendResume && params.asset) {
            const resumeBuffer = await this.resolvePlainAssetBuffer(params.asset);
            if (resumeBuffer) {
                form.append('resume', resumeBuffer, {
                    filename: this.resolveFilename(params.asset),
                    contentType: this.resolveContentType(params.asset),
                });
            }
        }
        try {
            const response = await axios_1.default.post(endpoint, form, {
                headers: form.getHeaders(),
                maxBodyLength: Infinity,
                timeout: Number(process.env.OSHINT_TIMEOUT_MS || 45000),
            });
            return {
                status: 'SUBMITTED',
                endpoint,
                mode,
                result: response.data,
            };
        }
        catch (err) {
            const status = (err === null || err === void 0 ? void 0 : err.code) === 'ECONNREFUSED' || (err === null || err === void 0 ? void 0 : err.code) === 'ENOTFOUND' ? 'UNAVAILABLE' : 'FAILED';
            const reason = ((_d = (_c = err === null || err === void 0 ? void 0 : err.response) === null || _c === void 0 ? void 0 : _c.data) === null || _d === void 0 ? void 0 : _d.detail) || ((_f = (_e = err === null || err === void 0 ? void 0 : err.response) === null || _e === void 0 ? void 0 : _e.data) === null || _f === void 0 ? void 0 : _f.message) || (err === null || err === void 0 ? void 0 : err.message) || 'OSINT intake failed';
            const subject = candidateEmail || candidateName;
            this.logger.warn(`OSINT intake ${status.toLowerCase()} for ${subject}: ${reason}`);
            return { status, endpoint, mode, reason };
        }
    }
    resolveMode(hasResume, candidateEmail, candidateName) {
        if (hasResume)
            return 'resume';
        if (candidateName && candidateEmail)
            return 'name_email';
        if (candidateName)
            return 'name_only';
        return 'email_only';
    }
    looksLikeResume(asset, itemDocType) {
        var _a, _b;
        const haystack = `${itemDocType !== null && itemDocType !== void 0 ? itemDocType : ''} ${(_a = asset.title) !== null && _a !== void 0 ? _a : ''} ${(_b = asset.type) !== null && _b !== void 0 ? _b : ''}`.toLowerCase();
        return /\b(resume|résumé|cv|curriculum vitae)\b/.test(haystack);
    }
    async resolvePlainAssetBuffer(asset) {
        if (!asset.encrypted_cid)
            return null;
        try {
            const encryptedBuffer = await this.ipfsService.getFromIpfs(asset.encrypted_cid);
            if (!asset.wrapped_key)
                return encryptedBuffer;
            return this.decryptAssetBuffer(encryptedBuffer, asset.wrapped_key);
        }
        catch (err) {
            this.logger.warn(`Could not read asset ${asset.asset_id} for OSINT intake: ${(err === null || err === void 0 ? void 0 : err.message) || err}`);
            return null;
        }
    }
    decryptAssetBuffer(encryptedBuffer, wrappedKeyBase64) {
        const decoded = Buffer.from(wrappedKeyBase64, 'base64').toString('utf8');
        const wrappedKeyData = JSON.parse(decoded);
        const rawKeyHex = wrappedKeyData.ciphertext.replace('sig_locked_', '');
        const rawKeyBytes = Buffer.from(rawKeyHex, 'hex');
        const iv = encryptedBuffer.subarray(0, 12);
        const authTag = encryptedBuffer.subarray(encryptedBuffer.length - 16);
        const ciphertext = encryptedBuffer.subarray(12, encryptedBuffer.length - 16);
        const decipher = (0, crypto_1.createDecipheriv)('aes-256-gcm', rawKeyBytes, iv);
        decipher.setAuthTag(authTag);
        return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    }
    resolveFilename(asset) {
        const title = (asset.title || 'resume.pdf').trim();
        if (/\.(pdf|docx)$/i.test(title))
            return title;
        const contentType = this.resolveContentType(asset);
        return `${title}.${contentType.includes('word') || contentType.includes('docx') ? 'docx' : 'pdf'}`;
    }
    resolveContentType(asset) {
        const type = asset.type || '';
        if (type.includes('pdf'))
            return 'application/pdf';
        if (type.includes('word') || type.includes('docx')) {
            return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
        }
        return 'application/pdf';
    }
};
exports.OsintIntakeService = OsintIntakeService;
exports.OsintIntakeService = OsintIntakeService = OsintIntakeService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [ipfs_service_1.IpfsService])
], OsintIntakeService);
