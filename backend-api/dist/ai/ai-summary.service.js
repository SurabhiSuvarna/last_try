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
exports.AiSummaryService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const groq_sdk_1 = require("groq-sdk");
const ai_summary_entity_1 = require("./ai-summary.entity");
const certificate_entity_1 = require("../certificates/certificate.entity");
const user_entity_1 = require("../users/user.entity");
let AiSummaryService = class AiSummaryService {
    constructor(repo, certRepo, userRepo) {
        this.repo = repo;
        this.certRepo = certRepo;
        this.userRepo = userRepo;
    }
    async getByEmailOrWallet(email, wallet) {
        if (email) {
            const found = await this.repo.findOne({ where: { email } });
            if (found)
                return found;
        }
        if (wallet) {
            const found = await this.repo.findOne({
                where: { wallet_address: wallet },
            });
            if (found)
                return found;
        }
        return null;
    }
    async saveSummary(params) {
        var _a, _b, _c;
        const existing = await this.getByEmailOrWallet(params.email, params.wallet_address);
        if (existing) {
            existing.summary = params.summary;
            if (params.certificate_count !== undefined) {
                existing.certificate_count = params.certificate_count;
            }
            return this.repo.save(existing);
        }
        const created = this.repo.create({
            email: (_a = params.email) !== null && _a !== void 0 ? _a : null,
            wallet_address: (_b = params.wallet_address) !== null && _b !== void 0 ? _b : null,
            summary: params.summary,
            certificate_count: (_c = params.certificate_count) !== null && _c !== void 0 ? _c : 0,
        });
        return this.repo.save(created);
    }
    async getCertificates(email, wallet) {
        const allCertificates = await this.certRepo.find({
            order: { created_at: "DESC" },
        });
        if (!allCertificates.length)
            return [];
        const matches = allCertificates.filter((cert) => {
            var _a;
            const metadata = ((_a = cert.metadata) !== null && _a !== void 0 ? _a : {});
            const metadataEmail = metadata.recipient_email ||
                metadata.recipientEmail ||
                metadata.email ||
                metadata.user_email ||
                "";
            const metadataWallet = metadata.holderWallet ||
                metadata.issuerWallet ||
                metadata.wallet ||
                metadata.ownerWallet ||
                metadata.recipient_wallet ||
                "";
            const emailMatch = email &&
                metadataEmail &&
                metadataEmail.toLowerCase() === email.toLowerCase();
            const walletMatch = wallet &&
                metadataWallet &&
                metadataWallet.toLowerCase() === wallet.toLowerCase();
            return emailMatch || walletMatch;
        });
        if (!matches.length) {
            return allCertificates.filter((c) => c.metadata && Object.keys(c.metadata).length > 0);
        }
        return matches;
    }
    async getOrganizationInsights() {
        const summaries = await this.repo.find({
            order: { updated_at: "DESC" },
        });
        const results = await Promise.all(summaries.map(async (s) => {
            var _a, _b, _c, _d, _e;
            let full_name = null;
            if (s.email) {
                const user = await this.userRepo.findOne({
                    where: { email: s.email },
                });
                full_name = (_a = user === null || user === void 0 ? void 0 : user.full_name) !== null && _a !== void 0 ? _a : null;
            }
            if (!full_name && s.wallet_address) {
                const user = await this.userRepo.findOne({
                    where: { wallet_address: s.wallet_address },
                });
                full_name = (_b = user === null || user === void 0 ? void 0 : user.full_name) !== null && _b !== void 0 ? _b : null;
            }
            return {
                email: (_d = (_c = s.email) !== null && _c !== void 0 ? _c : s.wallet_address) !== null && _d !== void 0 ? _d : "Unknown",
                full_name,
                summary: (_e = s.summary) !== null && _e !== void 0 ? _e : null,
                status: s.summary ? "available" : "not_generated",
                certificate_count: s.certificate_count,
                updated_at: s.updated_at,
            };
        }));
        return results;
    }
    async extractCertificateMetadata(text) {
        var _a, _b, _c, _d;
        if (!process.env.GROQ_API_KEY) {
            throw new Error("GROQ_API_KEY missing");
        }
        const groq = new groq_sdk_1.default({ apiKey: process.env.GROQ_API_KEY });
        const prompt = `
Extract structured certificate metadata.

Return ONLY valid JSON.

Fields:
title
recipient
recipient_email
issuer
date
description

Certificate text:
${text}
`;
        const completion = await groq.chat.completions.create({
            model: "llama-3.1-8b-instant",
            temperature: 0,
            messages: [{ role: "user", content: prompt }],
        });
        const output = (_d = (_c = (_b = (_a = completion.choices) === null || _a === void 0 ? void 0 : _a[0]) === null || _b === void 0 ? void 0 : _b.message) === null || _c === void 0 ? void 0 : _c.content) !== null && _d !== void 0 ? _d : "";
        try {
            const cleaned = output
                .replace(/```json/g, "")
                .replace(/```/g, "")
                .trim();
            const match = cleaned.match(/\{[\s\S]*?\}/);
            if (!match)
                return {};
            return JSON.parse(match[0]);
        }
        catch {
            return {};
        }
    }
    async generateSummaryFromCertificates(email, wallet) {
        var _a, _b, _c, _d, _e, _f, _g, _h;
        const certificates = await this.getCertificates(email, wallet);
        if (!certificates.length) {
            return "No certificates found to generate profile.";
        }
        const existing = await this.getByEmailOrWallet(email, wallet);
        if (existing && existing.certificate_count === certificates.length) {
            console.log("Using cached AI summary");
            return existing.summary;
        }
        console.log("Regenerating AI summary with latest certificates");
        const seen = new Set();
        const normalized = certificates
            .map((c) => {
            var _a, _b, _c, _d, _e, _f, _g, _h, _j;
            const m = ((_a = c.metadata) !== null && _a !== void 0 ? _a : {});
            return {
                title: (_b = m.title) !== null && _b !== void 0 ? _b : "",
                description: (_c = m.description) !== null && _c !== void 0 ? _c : "",
                recipient: (_f = (_e = (_d = m.recipient) !== null && _d !== void 0 ? _d : m.recipient_fullname) !== null && _e !== void 0 ? _e : m.recipientName) !== null && _f !== void 0 ? _f : "",
                issuer: (_j = (_h = (_g = m.issuer) !== null && _g !== void 0 ? _g : m.issuerName) !== null && _h !== void 0 ? _h : m.organization) !== null && _j !== void 0 ? _j : "",
            };
        })
            .filter((c) => {
            if (!c.title)
                return false;
            const key = `${c.title}-${c.issuer}`;
            if (seen.has(key))
                return false;
            seen.add(key);
            return true;
        });
        console.log("=== CERTIFICATE DATA SENT TO AI ===");
        console.log(JSON.stringify(normalized, null, 2));
        let fullName = "";
        if (email) {
            const user = await this.userRepo.findOne({ where: { email } });
            fullName = (_a = user === null || user === void 0 ? void 0 : user.full_name) !== null && _a !== void 0 ? _a : email.split("@")[0];
        }
        if (!fullName && wallet) {
            const user = await this.userRepo.findOne({
                where: { wallet_address: wallet },
            });
            fullName = (_b = user === null || user === void 0 ? void 0 : user.full_name) !== null && _b !== void 0 ? _b : "";
        }
        if (!fullName)
            fullName = ((_c = normalized[0]) === null || _c === void 0 ? void 0 : _c.recipient) || "Candidate";
        if (!process.env.GROQ_API_KEY)
            return "GROQ_API_KEY missing";
        const groq = new groq_sdk_1.default({ apiKey: process.env.GROQ_API_KEY });
        const prompt = `
You are a professional resume writer.

Using ONLY the certificate data below, generate a structured resume-style profile.

Return output EXACTLY in this format:

Full Name: ${fullName}

Professional Summary:
(2–3 strong sentences describing strengths based ONLY on certificates)

Key Skills:
- Skill 1
- Skill 2
- Skill 3
- Skill 4
(Maximum 6 skills. Extract only from certificate titles or descriptions.)

Certifications & Achievements:
- Certificate Title – Issuer (short impact statement)
- Certificate Title – Issuer (short impact statement)

Rules:
Do NOT invent experience
Do NOT add skills not present in certificates
Keep concise and professional
No markdown symbols like ** or ###

Certificate Data:
${JSON.stringify(normalized, null, 2)}
`;
        const completion = await groq.chat.completions.create({
            model: "llama-3.1-8b-instant",
            messages: [{ role: "user", content: prompt }],
            temperature: 0.4,
        });
        const summary = (_h = (_g = (_f = (_e = (_d = completion.choices) === null || _d === void 0 ? void 0 : _d[0]) === null || _e === void 0 ? void 0 : _e.message) === null || _f === void 0 ? void 0 : _f.content) === null || _g === void 0 ? void 0 : _g.trim()) !== null && _h !== void 0 ? _h : "Unable to generate summary.";
        await this.saveSummary({
            email,
            wallet_address: wallet,
            summary,
            certificate_count: certificates.length,
        });
        return summary;
    }
};
exports.AiSummaryService = AiSummaryService;
exports.AiSummaryService = AiSummaryService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(ai_summary_entity_1.AiSummary)),
    __param(1, (0, typeorm_1.InjectRepository)(certificate_entity_1.Certificate)),
    __param(2, (0, typeorm_1.InjectRepository)(user_entity_1.User)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository])
], AiSummaryService);
