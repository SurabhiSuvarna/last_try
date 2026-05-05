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
exports.VerificationAgentService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const groq_sdk_1 = require("groq-sdk");
const asset_entity_1 = require("../assets/asset.entity");
const user_entity_1 = require("../users/user.entity");
const ipfs_service_1 = require("../ipfs/ipfs.service");
const certificate_entity_1 = require("../certificates/certificate.entity");
const extract_service_1 = require("../extract/extract.service");
const doc_metadata_entity_1 = require("../doc-metadata/doc-metadata.entity");
const ai_summary_entity_1 = require("../ai/ai-summary.entity");
function cleanJSON(text) {
    return text.replace(/```json/g, '').replace(/```/g, '').trim();
}
function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
}
async function fetchWithRetry(ipfsService, cid, retries = 3, delayMs = 4000) {
    var _a, _b, _c;
    for (let attempt = 1; attempt <= retries; attempt++) {
        try {
            return await ipfsService.getFromIpfs(cid);
        }
        catch (err) {
            const shouldRetry = ((_a = err === null || err === void 0 ? void 0 : err.message) === null || _a === void 0 ? void 0 : _a.includes('429')) ||
                ((_b = err === null || err === void 0 ? void 0 : err.message) === null || _b === void 0 ? void 0 : _b.includes('ECONNRESET')) ||
                ((_c = err === null || err === void 0 ? void 0 : err.message) === null || _c === void 0 ? void 0 : _c.includes('timeout'));
            if (shouldRetry && attempt < retries) {
                const wait = delayMs * attempt;
                console.log(`[VerificationAgent] Attempt ${attempt} failed, retrying in ${wait}ms…`);
                await sleep(wait);
                continue;
            }
            throw err;
        }
    }
    return null;
}
async function decryptAssetBuffer(encryptedBuffer, wrappedKeyBase64) {
    const decoded = Buffer.from(wrappedKeyBase64, 'base64').toString('utf8');
    const wrappedKeyData = JSON.parse(decoded);
    const rawKeyHex = wrappedKeyData.ciphertext.replace('sig_locked_', '');
    const rawKeyBytes = Buffer.from(rawKeyHex, 'hex');
    const { createDecipheriv } = await Promise.resolve().then(() => require('crypto'));
    const iv = encryptedBuffer.slice(0, 12);
    const authTag = encryptedBuffer.slice(encryptedBuffer.length - 16);
    const ciphertext = encryptedBuffer.slice(12, encryptedBuffer.length - 16);
    const decipher = createDecipheriv('aes-256-gcm', rawKeyBytes, iv);
    decipher.setAuthTag(authTag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}
function normaliseSkills(raw) {
    if (!Array.isArray(raw))
        return [];
    return raw
        .filter((s) => typeof s === 'string' && s.length > 0)
        .map((s) => s.toLowerCase().trim());
}
function normaliseFilename(name) {
    return name
        .toLowerCase()
        .replace(/_\d{10,}(\.\w+)$/, '$1')
        .trim();
}
function parseSkillsFromSummary(summaryText) {
    const skills = [];
    const skillsSection = summaryText.match(/Key Skills:\s*([\s\S]*?)(?:\n\n|\nCertifications|$)/i);
    if (!skillsSection)
        return skills;
    const lines = skillsSection[1].split('\n');
    for (const line of lines) {
        const trimmed = line.replace(/^[-•*]\s*/, '').trim();
        if (trimmed.length > 1 && trimmed.length < 80) {
            skills.push(trimmed.toLowerCase());
        }
    }
    return skills;
}
let VerificationAgentService = class VerificationAgentService {
    constructor(assetRepo, userRepo, certRepo, docMetaRepo, aiSummaryRepo, ipfsService, extractService) {
        this.assetRepo = assetRepo;
        this.userRepo = userRepo;
        this.certRepo = certRepo;
        this.docMetaRepo = docMetaRepo;
        this.aiSummaryRepo = aiSummaryRepo;
        this.ipfsService = ipfsService;
        this.extractService = extractService;
        this.groq = new groq_sdk_1.default({ apiKey: process.env.GROQ_API_KEY });
    }
    async getCandidateEmails() {
        const rows = await this.assetRepo
            .createQueryBuilder('asset')
            .select('DISTINCT asset.recipient_email', 'email')
            .where('asset.recipient_email IS NOT NULL')
            .andWhere("asset.recipient_email != ''")
            .orderBy('asset.recipient_email', 'ASC')
            .getRawMany();
        return rows.map((r) => r.email).filter(Boolean);
    }
    async analyzeByEmail(candidateEmail, requirementsText) {
        const aiSummaryMeta = await this.resolveFromAiSummary(candidateEmail);
        if (aiSummaryMeta) {
            console.log(`[VerificationAgent] ✓ Tier-0 ai_summary for ${candidateEmail} — ` +
                `${aiSummaryMeta.text.length} chars, ${aiSummaryMeta.skills.length} skills`);
            const requirements = await this.parseRequirements(requirementsText);
            const results = await this.evaluateRequirements(requirements, aiSummaryMeta.text, aiSummaryMeta.skills);
            return this.buildReport(candidateEmail, 1, results);
        }
        console.log(`[VerificationAgent] No ai_summary for ${candidateEmail} — falling back to asset extraction`);
        const assets = await this.fetchAllAssetsForEmail(candidateEmail);
        if (!assets.length) {
            return this.insufficientReport(candidateEmail, 0, `No documents found for ${candidateEmail}.`, `Candidate ${candidateEmail} has not uploaded any documents.`);
        }
        const resolved = [];
        let ipfsFetchCount = 0;
        for (const asset of assets) {
            try {
                const result = await this.resolveMetadata(asset, ipfsFetchCount > 0);
                if (result) {
                    if (result.source === 'extracted')
                        ipfsFetchCount++;
                    resolved.push(result);
                }
            }
            catch (err) {
                console.warn(`[VerificationAgent] resolveMetadata failed for "${asset.title}": ${err === null || err === void 0 ? void 0 : err.message}`);
            }
        }
        console.log(`[VerificationAgent] Resolved ${resolved.length}/${assets.length} ` +
            `(cert_cache: ${resolved.filter((r) => r.source === 'cert_cache').length}, ` +
            `doc_metadata: ${resolved.filter((r) => r.source === 'doc_metadata').length}, ` +
            `extracted: ${resolved.filter((r) => r.source === 'extracted').length})`);
        if (!resolved.length) {
            return this.insufficientReport(candidateEmail, assets.length, `Found ${assets.length} document(s) but could not read metadata. Try again shortly.`, 'Metadata resolution failed for all documents.');
        }
        const requirements = await this.parseRequirements(requirementsText);
        const combinedText = resolved.map((d) => `=== ${d.title} ===\n${d.text}`).join('\n\n');
        const allSkills = [...new Set(resolved.flatMap((d) => d.skills))];
        const results = await this.evaluateRequirements(requirements, combinedText, allSkills);
        return this.buildReport(candidateEmail, resolved.length, results);
    }
    async analyzeAssets(candidateEmail, requirementsText, assets) {
        if (!assets.length) {
            return this.insufficientReport(candidateEmail, 0, `No submitted documents found for ${candidateEmail}.`, `Candidate ${candidateEmail} has not submitted any readable documents for this request.`);
        }
        const resolved = [];
        let ipfsFetchCount = 0;
        for (const asset of assets) {
            try {
                const result = await this.resolveMetadata(asset, ipfsFetchCount > 0);
                if (result) {
                    if (result.source === 'extracted')
                        ipfsFetchCount++;
                    resolved.push(result);
                }
            }
            catch (err) {
                console.warn(`[VerificationAgent] invite asset metadata failed for "${asset.title}": ${err === null || err === void 0 ? void 0 : err.message}`);
            }
        }
        if (!resolved.length) {
            return this.insufficientReport(candidateEmail, assets.length, `Found ${assets.length} submitted document(s) but could not read metadata.`, 'Metadata resolution failed for submitted documents.');
        }
        const requirements = await this.parseRequirements(requirementsText);
        const combinedText = resolved.map((d) => `=== ${d.title} ===\n${d.text}`).join('\n\n');
        const allSkills = [...new Set(resolved.flatMap((d) => d.skills))];
        const results = await this.evaluateRequirements(requirements, combinedText, allSkills);
        return this.buildReport(candidateEmail, resolved.length, results);
    }
    async analyzeById(verificationId) {
        const { Verification } = await Promise.resolve().then(() => require('../verifications/verification.entity'));
        const verRepo = this.assetRepo.manager.getRepository(Verification);
        const verification = await verRepo.findOne({ where: { verification_id: verificationId } });
        if (!verification)
            throw new common_1.NotFoundException(`Verification ${verificationId} not found`);
        const requirementsText = verification.description || 'Verify the uploaded document is authentic and valid';
        const report = await this.analyzeByEmail(verification.requester_email, requirementsText);
        return { ...report, verification_id: verificationId };
    }
    async resolveFromAiSummary(email) {
        try {
            const row = await this.aiSummaryRepo.findOne({
                where: { email },
                order: { updated_at: 'DESC' },
            });
            if (!(row === null || row === void 0 ? void 0 : row.summary) || row.summary.length < 20)
                return null;
            const skills = parseSkillsFromSummary(row.summary);
            console.log(`[VerificationAgent] ai_summary found for ${email}: ` +
                `certificate_count=${row.certificate_count}, skills=${JSON.stringify(skills)}`);
            return {
                title: 'AI Profile Summary',
                text: row.summary,
                skills,
                source: 'ai_summary',
            };
        }
        catch (err) {
            console.warn(`[VerificationAgent] ai_summary lookup failed for ${email}: ${err === null || err === void 0 ? void 0 : err.message}`);
            return null;
        }
    }
    async resolveMetadata(asset, addDelay = false) {
        var _a, _b, _c;
        if (asset.asset_id) {
            try {
                const cert = await this.certRepo.findOne({ where: { asset_id: asset.asset_id } });
                if (cert === null || cert === void 0 ? void 0 : cert.metadata) {
                    const meta = cert.metadata;
                    const text = (_b = (_a = meta.extracted_text) !== null && _a !== void 0 ? _a : meta.extractedText) !== null && _b !== void 0 ? _b : '';
                    if (text.length > 20) {
                        console.log(`[VerificationAgent] ✓ cert_cache "${asset.title}" (${text.length} chars)`);
                        return {
                            title: asset.title,
                            text,
                            skills: normaliseSkills(meta.skills),
                            source: 'cert_cache',
                        };
                    }
                }
            }
            catch (err) {
                console.warn(`[VerificationAgent] cert lookup failed for "${asset.title}": ${err === null || err === void 0 ? void 0 : err.message}`);
            }
        }
        try {
            const docMeta = await this.docMetaRepo.findOne({ where: { document_id: asset.asset_id } });
            if ((docMeta === null || docMeta === void 0 ? void 0 : docMeta.extracted_text) && docMeta.extracted_text.length > 20) {
                console.log(`[VerificationAgent] ✓ doc_metadata "${asset.title}" (${docMeta.extracted_text.length} chars)`);
                return {
                    title: asset.title,
                    text: docMeta.extracted_text,
                    skills: normaliseSkills(docMeta.skills),
                    source: 'doc_metadata',
                };
            }
        }
        catch (err) {
            console.warn(`[VerificationAgent] doc_metadata lookup failed for "${asset.title}": ${err === null || err === void 0 ? void 0 : err.message}`);
        }
        if (!asset.encrypted_cid)
            return null;
        if (addDelay)
            await sleep(2000);
        console.log(`[VerificationAgent] Tier-3 extracting "${asset.title}" from Pinata…`);
        try {
            const encryptedBuffer = await fetchWithRetry(this.ipfsService, asset.encrypted_cid);
            if (!(encryptedBuffer === null || encryptedBuffer === void 0 ? void 0 : encryptedBuffer.length))
                return null;
            let fileBuffer = encryptedBuffer;
            if (asset.wrapped_key) {
                try {
                    fileBuffer = await decryptAssetBuffer(encryptedBuffer, asset.wrapped_key);
                }
                catch (err) {
                    console.warn(`[VerificationAgent] Decryption failed for "${asset.title}": ${err === null || err === void 0 ? void 0 : err.message}`);
                    return null;
                }
            }
            const mime = this.detectMime(fileBuffer);
            if (!mime)
                return null;
            const syntheticFile = {
                fieldname: 'file',
                originalname: asset.title || 'document',
                encoding: '7bit',
                mimetype: mime,
                buffer: fileBuffer,
                size: fileBuffer.length,
                stream: null,
                destination: '',
                filename: '',
                path: '',
            };
            const result = await this.extractService.extractCertificate(syntheticFile);
            const extractedText = (_c = result === null || result === void 0 ? void 0 : result.extractedText) !== null && _c !== void 0 ? _c : '';
            if (extractedText.length <= 20)
                return null;
            const skills = await this.extractSkillsFromText(extractedText);
            await this.persistDocMetadata(asset, extractedText, skills);
            console.log(`[VerificationAgent] ✓ Extracted "${asset.title}" — ${extractedText.length} chars, ${skills.length} skills`);
            return { title: asset.title, text: extractedText, skills, source: 'extracted' };
        }
        catch (err) {
            console.warn(`[VerificationAgent] Tier-3 failed for "${asset.title}": ${err === null || err === void 0 ? void 0 : err.message}`);
            return null;
        }
    }
    async persistDocMetadata(asset, extractedText, skills) {
        var _a, _b;
        try {
            const existing = await this.docMetaRepo.findOne({ where: { document_id: asset.asset_id } });
            const payload = {
                document_id: asset.asset_id,
                owner_email: (_a = asset.recipient_email) !== null && _a !== void 0 ? _a : '',
                title: (_b = asset.title) !== null && _b !== void 0 ? _b : '',
                extracted_text: extractedText,
                skills,
                confidence_score: 0.9,
            };
            if (existing) {
                await this.docMetaRepo.save({ ...existing, ...payload });
            }
            else {
                await this.docMetaRepo.save(this.docMetaRepo.create(payload));
            }
        }
        catch (err) {
            console.warn(`[VerificationAgent] Failed to persist doc_metadata for "${asset.title}": ${err === null || err === void 0 ? void 0 : err.message}`);
        }
    }
    async extractSkillsFromText(text) {
        var _a, _b, _c;
        try {
            const response = await this.groq.chat.completions.create({
                model: 'llama-3.1-8b-instant',
                temperature: 0,
                max_tokens: 256,
                messages: [
                    {
                        role: 'system',
                        content: `Extract technical and professional skills from the document text.
Return ONLY a JSON array of lowercase skill strings.
Example: ["java", "spring boot", "problem solving", "aws", "bachelor of engineering"]
Include: programming languages, frameworks, certifications, degrees, soft skills, tools.`,
                    },
                    { role: 'user', content: `Extract skills from:\n\n${text.substring(0, 2000)}` },
                ],
            });
            const raw = (_c = (_b = (_a = response.choices[0]) === null || _a === void 0 ? void 0 : _a.message) === null || _b === void 0 ? void 0 : _b.content) !== null && _c !== void 0 ? _c : '[]';
            const parsed = JSON.parse(cleanJSON(raw));
            return Array.isArray(parsed) ? parsed.map((s) => s.toLowerCase().trim()) : [];
        }
        catch {
            return [];
        }
    }
    async fetchAllAssetsForEmail(email) {
        var _a;
        const assetMap = new Map();
        const byEmail = await this.assetRepo.find({
            where: { recipient_email: email },
            order: { created_at: 'DESC' },
        });
        byEmail.forEach((a) => assetMap.set(a.asset_id, a));
        const user = await this.userRepo.findOne({ where: { email } });
        if (user === null || user === void 0 ? void 0 : user.wallet_address) {
            const byWallet = await this.assetRepo
                .createQueryBuilder('asset')
                .where('LOWER(asset.owner_id) = :wallet', { wallet: user.wallet_address.toLowerCase() })
                .orderBy('asset.created_at', 'DESC')
                .getMany();
            byWallet.forEach((a) => assetMap.set(a.asset_id, a));
        }
        const byCid = new Map();
        for (const asset of assetMap.values()) {
            if (asset.encrypted_cid && !byCid.has(asset.encrypted_cid)) {
                byCid.set(asset.encrypted_cid, asset);
            }
        }
        const byNormName = new Map();
        for (const asset of byCid.values()) {
            const normName = normaliseFilename((_a = asset.title) !== null && _a !== void 0 ? _a : '');
            if (!byNormName.has(normName)) {
                byNormName.set(normName, asset);
            }
            else {
                const existing = byNormName.get(normName);
                const existingDate = existing.created_at ? new Date(existing.created_at).getTime() : 0;
                const assetDate = asset.created_at ? new Date(asset.created_at).getTime() : 0;
                if (assetDate > existingDate)
                    byNormName.set(normName, asset);
            }
        }
        const all = Array.from(byNormName.values());
        if (!all.length)
            return [];
        let cachedIds = new Set();
        try {
            const existingDocMeta = await this.docMetaRepo
                .createQueryBuilder('dm')
                .select('dm.document_id')
                .where('dm.document_id IN (:...ids)', { ids: all.map((a) => a.asset_id) })
                .andWhere("dm.extracted_text IS NOT NULL AND dm.extracted_text != ''")
                .getMany();
            cachedIds = new Set(existingDocMeta.map((dm) => dm.document_id));
        }
        catch { }
        all.sort((a, b) => {
            const aCached = cachedIds.has(a.asset_id) ? 0 : 1;
            const bCached = cachedIds.has(b.asset_id) ? 0 : 1;
            return aCached - bCached;
        });
        return all;
    }
    async parseRequirements(description) {
        var _a, _b, _c;
        if (!description.trim())
            return ['Verify the uploaded document is authentic and valid'];
        const response = await this.groq.chat.completions.create({
            model: 'llama-3.1-8b-instant',
            temperature: 0,
            max_tokens: 512,
            messages: [
                {
                    role: 'system',
                    content: `You are a requirements extractor. Extract a list of specific, checkable requirements.
Return ONLY a JSON array of requirement strings.
Example: ["Candidate has experience with Java", "Candidate holds a valid degree"]`,
                },
                { role: 'user', content: `Extract requirements from: "${description}"` },
            ],
        });
        const raw = (_c = (_b = (_a = response.choices[0]) === null || _a === void 0 ? void 0 : _a.message) === null || _b === void 0 ? void 0 : _b.content) !== null && _c !== void 0 ? _c : '[]';
        try {
            const parsed = JSON.parse(cleanJSON(raw));
            if (Array.isArray(parsed) && parsed.length)
                return parsed;
        }
        catch { }
        return [description];
    }
    async evaluateRequirements(requirements, documentText, allSkills) {
        return Promise.all(requirements.map((req) => this.evaluateSingleRequirement(req, documentText, allSkills)));
    }
    async evaluateSingleRequirement(requirement, documentText, allSkills) {
        var _a, _b, _c;
        const reqLower = requirement.toLowerCase();
        const matchedSkill = allSkills.find((skill) => {
            if (skill.length < 3)
                return false;
            if (reqLower.includes(skill))
                return true;
            const words = skill.split(' ');
            return (words.length > 1 &&
                words.every((w) => w.length > 2 && reqLower.includes(w)));
        });
        if (matchedSkill) {
            return {
                requirement,
                status: 'FULFILLED',
                confidence: 1.0,
                reasoning: `Confirmed — "${matchedSkill}" is listed in their documents.`,
                evidence: matchedSkill,
            };
        }
        const systemPrompt = `You are a strict document verification agent.
Your job is to decide whether a candidate's profile explicitly proves a requirement.

RULES:
- Return FULFILLED only if the skill or qualification is explicitly stated in the profile.
- Do NOT infer. Do NOT assume. Do NOT match loosely related topics.
- If the profile mentions "Python basics" but the requirement is "knows Python", that is FULFILLED.
- If the profile mentions "data analysis" but the requirement is "knows ML", that is NOT FULFILLED — return NO_PROOF.
- If you are uncertain, return NO_PROOF.
- For FULFILLED, write one short human-friendly sentence citing the exact source (e.g. "She completed a Python course at XYZ Institute.").
- Never fabricate evidence.

Return ONLY this JSON (no markdown, no explanation):
{
  "status": "FULFILLED" | "NO_PROOF" | "NEEDS_REVIEW",
  "reasoning": "<one short sentence>",
  "evidence": "<exact short excerpt from profile, or null>"
}`;
        try {
            const response = await this.groq.chat.completions.create({
                model: 'llama-3.1-8b-instant',
                temperature: 0,
                max_tokens: 512,
                messages: [
                    { role: 'system', content: systemPrompt },
                    {
                        role: 'user',
                        content: `Requirement: "${requirement}"\n\nCandidate Profile:\n---\n${documentText.substring(0, 3000)}\n---`,
                    },
                ],
            });
            const raw = (_c = (_b = (_a = response.choices[0]) === null || _a === void 0 ? void 0 : _a.message) === null || _b === void 0 ? void 0 : _b.content) !== null && _c !== void 0 ? _c : '{}';
            const parsed = JSON.parse(cleanJSON(raw));
            const status = ['FULFILLED', 'NO_PROOF', 'NEEDS_REVIEW'].includes(parsed.status)
                ? parsed.status
                : 'NO_PROOF';
            return {
                requirement,
                status,
                confidence: status === 'FULFILLED' ? 1.0 : status === 'NO_PROOF' ? 0 : 0.5,
                reasoning: parsed.reasoning || 'No supporting evidence found.',
                evidence: parsed.evidence || undefined,
            };
        }
        catch {
            return {
                requirement,
                status: 'NEEDS_REVIEW',
                confidence: 0.5,
                reasoning: 'Could not evaluate — manual review needed.',
            };
        }
    }
    buildReport(candidateEmail, documentsAnalyzed, results) {
        const fulfilled = results.filter((r) => r.status === 'FULFILLED');
        const needsReview = results.filter((r) => r.status === 'NEEDS_REVIEW');
        const noProof = results.filter((r) => r.status === 'NO_PROOF');
        let overall_status;
        if (fulfilled.length === results.length)
            overall_status = 'FULFILLED';
        else if (fulfilled.length > 0 && needsReview.length === 0 && noProof.length === 0)
            overall_status = 'FULFILLED';
        else if (fulfilled.length > 0)
            overall_status = 'PARTIALLY_FULFILLED';
        else if (needsReview.length > 0)
            overall_status = 'NEEDS_REVIEW';
        else
            overall_status = 'INSUFFICIENT';
        const escalate_to_human = needsReview.length > 0 || noProof.length > 0;
        const escalation_reason = escalate_to_human
            ? [
                needsReview.length > 0 && `${needsReview.length} requirement(s) could not be confirmed`,
                noProof.length > 0 && `${noProof.length} requirement(s) have no supporting evidence`,
            ].filter(Boolean).join('; ')
            : undefined;
        return {
            candidate_email: candidateEmail,
            documents_analyzed: documentsAnalyzed,
            overall_status,
            overall_confidence: overall_status === 'FULFILLED' ? 1.0 : overall_status === 'INSUFFICIENT' ? 0 : 0.5,
            requirements: results,
            summary: `Analyzed profile for ${candidateEmail}. ` +
                `${results.length} requirement(s) checked: ${fulfilled.length} fulfilled, ` +
                `${needsReview.length} need review, ${noProof.length} have no proof. ` +
                (escalate_to_human ? 'Human review recommended.' : 'All requirements satisfied.'),
            escalate_to_human,
            escalation_reason,
            analyzed_at: new Date().toISOString(),
        };
    }
    insufficientReport(email, docs, summary, reason) {
        return {
            candidate_email: email,
            documents_analyzed: docs,
            overall_status: 'INSUFFICIENT',
            overall_confidence: 0,
            requirements: [],
            summary,
            escalate_to_human: true,
            escalation_reason: reason,
            analyzed_at: new Date().toISOString(),
        };
    }
    detectMime(buf) {
        if (buf.length < 4)
            return null;
        const hex = buf.slice(0, 4).toString('hex');
        if (hex === '25504446')
            return 'application/pdf';
        if (hex.startsWith('ffd8ff'))
            return 'image/jpeg';
        if (hex === '89504e47')
            return 'image/png';
        return null;
    }
};
exports.VerificationAgentService = VerificationAgentService;
exports.VerificationAgentService = VerificationAgentService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(asset_entity_1.Asset)),
    __param(1, (0, typeorm_1.InjectRepository)(user_entity_1.User)),
    __param(2, (0, typeorm_1.InjectRepository)(certificate_entity_1.Certificate)),
    __param(3, (0, typeorm_1.InjectRepository)(doc_metadata_entity_1.DocMetadata)),
    __param(4, (0, typeorm_1.InjectRepository)(ai_summary_entity_1.AiSummary)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        ipfs_service_1.IpfsService,
        extract_service_1.ExtractService])
], VerificationAgentService);
