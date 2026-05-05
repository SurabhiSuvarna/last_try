"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OsintProxyService = void 0;
const common_1 = require("@nestjs/common");
const axios_1 = require("axios");
const FormData = require("form-data");
let OsintProxyService = class OsintProxyService {
    constructor() {
        this.baseUrl = (process.env.OSHINT_API_URL ||
            process.env.OSINT_API_URL ||
            'http://127.0.0.1:8000').replace(/\/+$/, '');
    }
    async get(path, query) {
        try {
            const response = await axios_1.default.get(`${this.baseUrl}${path}`, {
                params: query,
                timeout: Number(process.env.OSHINT_TIMEOUT_MS || 45000),
            });
            return response.data;
        }
        catch (err) {
            this.throwProxyError(err);
        }
    }
    async resolveIdentityIntake(params) {
        var _a;
        const form = new FormData();
        for (const [key, value] of Object.entries((_a = params.body) !== null && _a !== void 0 ? _a : {})) {
            if (value === undefined || value === null || String(value).trim() === '')
                continue;
            form.append(key, String(value));
        }
        if (params.resume) {
            form.append('resume', params.resume.buffer, {
                filename: params.resume.originalname || 'resume.pdf',
                contentType: params.resume.mimetype || 'application/octet-stream',
            });
        }
        try {
            const response = await axios_1.default.post(`${this.baseUrl}/resolve_identity_intake`, form, {
                headers: form.getHeaders(),
                maxBodyLength: Infinity,
                timeout: Number(process.env.OSHINT_TIMEOUT_MS || 45000),
            });
            return response.data;
        }
        catch (err) {
            this.throwProxyError(err);
        }
    }
    throwProxyError(err) {
        var _a, _b, _c, _d;
        const status = Number(((_a = err === null || err === void 0 ? void 0 : err.response) === null || _a === void 0 ? void 0 : _a.status) || 502);
        const payload = (_b = err === null || err === void 0 ? void 0 : err.response) === null || _b === void 0 ? void 0 : _b.data;
        const message = (payload === null || payload === void 0 ? void 0 : payload.detail) ||
            (payload === null || payload === void 0 ? void 0 : payload.message) ||
            (payload === null || payload === void 0 ? void 0 : payload.error) ||
            (err === null || err === void 0 ? void 0 : err.message) ||
            'OSINT service unavailable';
        throw new common_1.HttpException({
            message,
            upstream_status: (_d = (_c = err === null || err === void 0 ? void 0 : err.response) === null || _c === void 0 ? void 0 : _c.status) !== null && _d !== void 0 ? _d : null,
            service: 'oshint',
        }, status >= 400 && status < 600 ? status : 502);
    }
};
exports.OsintProxyService = OsintProxyService;
exports.OsintProxyService = OsintProxyService = __decorate([
    (0, common_1.Injectable)()
], OsintProxyService);
