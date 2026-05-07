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
        var _a, _b, _c, _d, _e, _f, _g, _h;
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
        if ((_c = params.jobDescription) === null || _c === void 0 ? void 0 : _c.trim())
            form.append('job_description', params.jobDescription.trim());
        let hasResume = false;
        let resumeBuffer = null;
        if (params.resume) {
            resumeBuffer = params.resume.buffer;
            form.append('resume', resumeBuffer, {
                filename: params.resume.originalname || 'resume.pdf',
                contentType: params.resume.mimetype || 'application/pdf',
            });
            hasResume = true;
        }
        else if (params.asset && this.looksLikeResume(params.asset, params.itemDocType)) {
            resumeBuffer = await this.resolvePlainAssetBuffer(params.asset);
            if (resumeBuffer) {
                form.append('resume', resumeBuffer, {
                    filename: this.resolveFilename(params.asset),
                    contentType: this.resolveContentType(params.asset),
                });
                hasResume = true;
            }
        }
        const mode = this.resolveMode(hasResume, candidateEmail, candidateName);
        try {
            const response = await axios_1.default.post(endpoint, form, {
                headers: form.getHeaders(),
                maxBodyLength: Infinity,
                timeout: Number(process.env.OSHINT_TIMEOUT_MS || 45000),
            });
            const osintData = response.data;
            let verification;
            if ((_d = params.jobDescription) === null || _d === void 0 ? void 0 : _d.trim()) {
                this.logger.log(`[osint-intake] Running sync JD verification for ${candidateEmail || candidateName}`);
                try {
                    verification = await this.runJdVerification(osintData, params.jobDescription.trim(), resumeBuffer);
                    this.logger.log(`[osint-intake] JD verification complete: ` +
                        `trust=${verification.verification.trust_score}, ` +
                        `verified=${verification.verification.verified}/${verification.verification.total_claims}`);
                }
                catch (err) {
                    this.logger.warn(`[osint-intake] JD verification failed: ${err === null || err === void 0 ? void 0 : err.message}`);
                }
            }
            return {
                status: 'SUBMITTED',
                endpoint,
                mode,
                result: osintData,
                ...(verification ? { verification } : {}),
            };
        }
        catch (err) {
            const status = (err === null || err === void 0 ? void 0 : err.code) === 'ECONNREFUSED' || (err === null || err === void 0 ? void 0 : err.code) === 'ENOTFOUND' ? 'UNAVAILABLE' : 'FAILED';
            const reason = ((_f = (_e = err === null || err === void 0 ? void 0 : err.response) === null || _e === void 0 ? void 0 : _e.data) === null || _f === void 0 ? void 0 : _f.detail) || ((_h = (_g = err === null || err === void 0 ? void 0 : err.response) === null || _g === void 0 ? void 0 : _g.data) === null || _h === void 0 ? void 0 : _h.message) || (err === null || err === void 0 ? void 0 : err.message) || 'OSINT intake failed';
            const subject = candidateEmail || candidateName;
            this.logger.warn(`OSINT intake ${status.toLowerCase()} for ${subject}: ${reason}`);
            return { status, endpoint, mode, reason };
        }
    }
    async runJdVerification(osintData, jobDescription, resumeBuffer) {
        var _a, _b;
        const requirements = this.extractRequirementsFromJd(jobDescription);
        this.logger.log(`[jd-verify] Extracted ${requirements.length} requirements: ${requirements.join(', ')}`);
        const osintSkills = this.extractOsintSkills(osintData);
        this.logger.log(`[jd-verify] OSINT raw data keys: ${Object.keys(osintData || {}).join(', ')}`);
        this.logger.log(`[jd-verify] intake.extracted: ${(_b = JSON.stringify((_a = osintData === null || osintData === void 0 ? void 0 : osintData.intake) === null || _a === void 0 ? void 0 : _a.extracted)) === null || _b === void 0 ? void 0 : _b.substring(0, 200)}`);
        this.logger.log(`[jd-verify] OSINT scraped skills: ${osintSkills.join(', ')}`);
        const resumeSkills = resumeBuffer ? this.extractSkillsFromResumeBuffer(resumeBuffer) : [];
        this.logger.log(`[jd-verify] Resume skills: ${resumeSkills.join(', ')}`);
        const allSkills = [...new Set([...osintSkills, ...resumeSkills])];
        this.logger.log(`[jd-verify] All candidate skills: ${allSkills.join(', ')}`);
        const claims = requirements.map(req => {
            const reqLower = req.toLowerCase();
            const match = allSkills.find(skill => skill.length > 2 && (reqLower.includes(skill) ||
                skill.includes(reqLower) ||
                this.isFuzzyMatch(reqLower, skill)));
            const verified = !!match;
            return {
                claim_type: 'jd_requirement',
                value: req,
                verified,
                status: verified ? '✅ VERIFIED' : '❌ UNVERIFIED',
                source: match
                    ? (osintSkills.includes(match) ? 'OSINT_SCRAPE' : 'RESUME_PARSE')
                    : 'NO_MATCH',
                ...(match ? { matched_by: match } : {}),
            };
        });
        const verifiedCount = claims.filter(c => c.verified).length;
        const unverifiedCount = claims.length - verifiedCount;
        const trustScore = claims.length > 0
            ? parseFloat((verifiedCount / claims.length).toFixed(2))
            : 0;
        const verdict = trustScore >= 0.75
            ? 'HIGH TRUST — most requirements verified via OSINT'
            : trustScore >= 0.5
                ? 'MEDIUM TRUST — partially verified, some documents needed'
                : 'LOW TRUST — most requirements unverified, documents required';
        this.logger.log(`[jd-verify] Result: ${verifiedCount}/${claims.length} verified, trust=${trustScore}, verdict="${verdict}"`);
        return {
            resume_claims: {
                employers: [],
                skills: resumeSkills,
                education: [],
            },
            requirements,
            verification: {
                total_claims: claims.length,
                verified: verifiedCount,
                unverified: unverifiedCount,
                trust_score: trustScore,
                verdict,
                claims,
            },
        };
    }
    extractRequirementsFromJd(jobDescription) {
        return jobDescription
            .split(/\r?\n/)
            .flatMap((line) => line
            .trim()
            .replace(/^[-*•]\s*/, '')
            .split(/\s+(?:or|and)\s+|[,;]+/)
            .map((segment) => segment.trim()))
            .map((line) => line.replace(/^(must\s+know|must\s+have|required\s*[:\-]?|required\s*[:\-]?)/i, ''))
            .map((line) => line.trim())
            .filter((line) => line.length > 2)
            .filter((line) => !/^required documents?:?$/i.test(line))
            .filter((line) => !/^(skills?|documents?|requirements?):?$/i.test(line));
    }
    extractOsintSkills(osintData) {
        var _a, _b, _c, _d;
        const skills = [];
        try {
            const goldenRecords = (osintData === null || osintData === void 0 ? void 0 : osintData.golden_records) || [];
            for (const record of goldenRecords) {
                const platforms = (record === null || record === void 0 ? void 0 : record.platforms) || [];
                for (const p of platforms) {
                    if (typeof p === 'string')
                        skills.push(p.toLowerCase());
                }
                const attrs = (record === null || record === void 0 ? void 0 : record.attributes) || {};
                const researchDomains = (attrs === null || attrs === void 0 ? void 0 : attrs.research_domains) || [];
                for (const d of researchDomains) {
                    if (typeof d === 'string')
                        skills.push(d.toLowerCase());
                }
            }
            const sourceDetails = (osintData === null || osintData === void 0 ? void 0 : osintData.source_details) || {};
            const githubDetails = sourceDetails === null || sourceDetails === void 0 ? void 0 : sourceDetails.github_octosuite;
            if (githubDetails) {
                const details = Array.isArray(githubDetails) ? githubDetails[0] : githubDetails;
                const langDist = (details === null || details === void 0 ? void 0 : details.language_distribution) || {};
                for (const lang of Object.keys(langDist)) {
                    skills.push(lang.toLowerCase());
                }
                const repos = (details === null || details === void 0 ? void 0 : details.repos) || [];
                for (const repo of repos) {
                    if (repo === null || repo === void 0 ? void 0 : repo.language)
                        skills.push(repo.language.toLowerCase());
                    const name = ((repo === null || repo === void 0 ? void 0 : repo.name) || '').toLowerCase();
                    const desc = ((repo === null || repo === void 0 ? void 0 : repo.description) || '').toLowerCase();
                    this.extractTechFromText(name + ' ' + desc, skills);
                }
                const profile = (details === null || details === void 0 ? void 0 : details.profile) || {};
                const bio = ((profile === null || profile === void 0 ? void 0 : profile.bio) || ((_a = profile === null || profile === void 0 ? void 0 : profile.account) === null || _a === void 0 ? void 0 : _a.bio) || '').toLowerCase();
                this.extractTechFromText(bio, skills);
            }
            const resolvedInputs = ((_b = osintData === null || osintData === void 0 ? void 0 : osintData.intake) === null || _b === void 0 ? void 0 : _b.resolved_inputs) || {};
            const enrichedAccounts = ((_c = osintData === null || osintData === void 0 ? void 0 : osintData.intake) === null || _c === void 0 ? void 0 : _c.enriched_social_accounts) || [];
            for (const account of enrichedAccounts) {
                if (account === null || account === void 0 ? void 0 : account.platform)
                    skills.push(account.platform.toLowerCase());
            }
            const extractedResume = (_d = osintData === null || osintData === void 0 ? void 0 : osintData.intake) === null || _d === void 0 ? void 0 : _d.extracted;
            if (extractedResume) {
                const resumeText = [
                    ...(extractedResume.usernames || []),
                    ...(extractedResume.institutions || []),
                ].join(' ').toLowerCase();
                this.extractTechFromText(resumeText, skills);
                const links = extractedResume.links || [];
                for (const link of links) {
                    if (link.platform)
                        skills.push(link.platform.toLowerCase());
                }
                if (extractedResume.text_length > 0) {
                    this.logger.log(`[jd-verify] Resume parsed by oshint: ${extractedResume.text_length} chars`);
                }
            }
        }
        catch (err) {
            this.logger.warn(`[jd-verify] Failed to extract OSINT skills: ${err === null || err === void 0 ? void 0 : err.message}`);
        }
        return [...new Set(skills.filter(s => s.length > 1))];
    }
    extractTechFromText(text, skills) {
        const techKeywords = [
            'python', 'javascript', 'typescript', 'java', 'c++', 'c#', 'go', 'rust',
            'react', 'node', 'nodejs', 'express', 'django', 'flask', 'fastapi', 'spring',
            'sql', 'postgresql', 'mysql', 'mongodb', 'redis', 'kafka', 'docker',
            'kubernetes', 'aws', 'gcp', 'azure', 'git', 'linux', 'html', 'css',
            'graphql', 'rest', 'api', 'machine learning', 'tensorflow', 'pytorch',
            'solidity', 'web3', 'blockchain', 'flutter', 'swift', 'kotlin',
            'nestjs', 'nextjs', 'vue', 'angular', 'tailwind', 'sass',
            'firebase', 'jenkins', 'devops', 'ci/cd',
        ];
        const matchesWholeWord = (keyword, haystack) => {
            const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const pattern = keyword.includes(' ')
                ? `(?<![A-Za-z0-9])${escaped.replace(/\s+/g, '\\s+')}(?![A-Za-z0-9])`
                : `(?<![A-Za-z0-9])${escaped}(?![A-Za-z0-9])`;
            return new RegExp(pattern, 'i').test(haystack);
        };
        for (const kw of techKeywords) {
            if (matchesWholeWord(kw, text))
                skills.push(kw);
        }
    }
    extractSkillsFromResumeBuffer(buffer) {
        try {
            const text = buffer.toString('utf8', 0, Math.min(buffer.length, 10000)).toLowerCase();
            const skills = [];
            this.extractTechFromText(text, skills);
            return [...new Set(skills)];
        }
        catch {
            return [];
        }
    }
    isFuzzyMatch(requirement, skill) {
        const normalizeWords = (text) => text
            .toLowerCase()
            .split(/[^a-z0-9#\+]+/)
            .filter((word) => word.length > 1);
        const reqWords = normalizeWords(requirement);
        const skillWords = normalizeWords(skill);
        if (reqWords.some((word) => skillWords.includes(word)))
            return true;
        if (skillWords.some((word) => reqWords.includes(word)))
            return true;
        const certMatch = requirement.match(/^(\w[\w#+]*)\s+certificate$/i);
        if (certMatch) {
            const lang = certMatch[1].toLowerCase();
            return skillWords.includes(lang);
        }
        return false;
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
