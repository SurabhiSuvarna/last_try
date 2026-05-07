import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import * as FormData from 'form-data';
import { createDecipheriv } from 'crypto';
import { Asset } from '../assets/asset.entity';
import { IpfsService } from '../ipfs/ipfs.service';

export interface JdClaim {
    claim_type: string;
    value: string;
    verified: boolean;
    status: string;
    source: string;
    matched_by?: string;
}

export interface JdVerification {
    total_claims: number;
    verified: number;
    unverified: number;
    trust_score: number | null;
    verdict: string;
    claims: JdClaim[];
}

export interface OsintVerificationResult {
    resume_claims: { employers: string[]; skills: string[]; education: string[] };
    requirements: string[];
    verification: JdVerification;
}

export interface OsintIntakeResult {
    status: 'SKIPPED' | 'SUBMITTED' | 'UNAVAILABLE' | 'FAILED';
    reason?: string;
    endpoint?: string;
    mode?: 'resume' | 'name_email' | 'name_only' | 'email_only';
    result?: unknown;
    verification?: OsintVerificationResult;
}

interface IngestCandidateParams {
    candidateEmail?: string | null;
    candidateName?: string | null;
    asset?: Asset | null;
    itemDocType?: string | null;
    jobDescription?: string | null;
    resume?: Express.Multer.File | null;
}

@Injectable()
export class OsintIntakeService {
    private readonly logger = new Logger(OsintIntakeService.name);
    private readonly baseUrl = (
        process.env.OSHINT_API_URL ||
        process.env.OSINT_API_URL ||
        'http://127.0.0.1:8000'
    ).replace(/\/+$/, '');

    constructor(private readonly ipfsService: IpfsService) { }

    async ingestCandidateFromSubmission(params: IngestCandidateParams): Promise<OsintIntakeResult> {
        const candidateEmail = params.candidateEmail?.trim().toLowerCase() || '';
        const candidateName = params.candidateName?.trim() || '';
        if (!candidateEmail && !candidateName) {
            return { status: 'SKIPPED', reason: 'candidate_email or candidate_name is required' };
        }

        const endpoint = `${this.baseUrl}/resolve_identity_intake`;
        const form = new FormData();
        if (candidateEmail) form.append('email', candidateEmail);
        if (candidateName) form.append('name', candidateName);
        if (params.jobDescription?.trim()) form.append('job_description', params.jobDescription.trim());

        // ── Resume resolution: prefer direct upload, fall back to asset ──
        let hasResume = false;
        let resumeBuffer: Buffer | null = null;

        if (params.resume) {
            resumeBuffer = params.resume.buffer;
            form.append('resume', resumeBuffer, {
                filename: params.resume.originalname || 'resume.pdf',
                contentType: params.resume.mimetype || 'application/pdf',
            });
            hasResume = true;
        } else if (params.asset && this.looksLikeResume(params.asset, params.itemDocType)) {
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
            const response = await axios.post(endpoint, form, {
                headers: form.getHeaders(),
                maxBodyLength: Infinity,
                timeout: Number(process.env.OSHINT_TIMEOUT_MS || 45_000),
            });

            const osintData = response.data;

            // ── Synchronous JD verification ──────────────────────────────
            // Run verification immediately using OSINT result + job description
            // so the frontend gets results in the same HTTP response
            let verification: OsintVerificationResult | undefined;

            if (params.jobDescription?.trim()) {
                this.logger.log(`[osint-intake] Running sync JD verification for ${candidateEmail || candidateName}`);
                try {
                    verification = await this.runJdVerification(
                        osintData,
                        params.jobDescription.trim(),
                        resumeBuffer,
                    );
                    this.logger.log(
                        `[osint-intake] JD verification complete: ` +
                        `trust=${verification.verification.trust_score}, ` +
                        `verified=${verification.verification.verified}/${verification.verification.total_claims}`
                    );
                } catch (err: any) {
                    this.logger.warn(`[osint-intake] JD verification failed: ${err?.message}`);
                }
            }

            return {
                status: 'SUBMITTED',
                endpoint,
                mode,
                result: osintData,
                ...(verification ? { verification } : {}),
            };
        } catch (err: any) {
            const status = err?.code === 'ECONNREFUSED' || err?.code === 'ENOTFOUND' ? 'UNAVAILABLE' : 'FAILED';
            const reason = err?.response?.data?.detail || err?.response?.data?.message || err?.message || 'OSINT intake failed';
            const subject = candidateEmail || candidateName;
            this.logger.warn(`OSINT intake ${status.toLowerCase()} for ${subject}: ${reason}`);
            return { status, endpoint, mode, reason };
        }
    }

    // ── Synchronous JD Verification ────────────────────────────────────────

    private async runJdVerification(
        osintData: any,
        jobDescription: string,
        resumeBuffer: Buffer | null,
    ): Promise<OsintVerificationResult> {

        // 1. Extract requirements from job description
        const requirements = this.extractRequirementsFromJd(jobDescription);
        this.logger.log(`[jd-verify] Extracted ${requirements.length} requirements: ${requirements.join(', ')}`);

        // 2. Extract skills from OSINT scrapped data
        const osintSkills = this.extractOsintSkills(osintData);
        this.logger.log(`[jd-verify] OSINT raw data keys: ${Object.keys(osintData || {}).join(', ')}`);
        this.logger.log(`[jd-verify] intake.extracted: ${JSON.stringify(osintData?.intake?.extracted)?.substring(0, 200)}`);
        this.logger.log(`[jd-verify] OSINT scraped skills: ${osintSkills.join(', ')}`);

        // 3. Extract skills from resume text if available
        const resumeSkills = resumeBuffer ? this.extractSkillsFromResumeBuffer(resumeBuffer) : [];
        this.logger.log(`[jd-verify] Resume skills: ${resumeSkills.join(', ')}`);

        // 4. Merge all candidate skills
        const allSkills = [...new Set([...osintSkills, ...resumeSkills])];
        this.logger.log(`[jd-verify] All candidate skills: ${allSkills.join(', ')}`);

        // 5. Verify each requirement against candidate skills
        const claims: JdClaim[] = requirements.map(req => {
            const reqLower = req.toLowerCase();
            const match = allSkills.find(skill =>
                skill.length > 2 && (
                    reqLower.includes(skill) ||
                    skill.includes(reqLower) ||
                    this.isFuzzyMatch(reqLower, skill)
                )
            );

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

        this.logger.log(
            `[jd-verify] Result: ${verifiedCount}/${claims.length} verified, trust=${trustScore}, verdict="${verdict}"`
        );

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
private extractRequirementsFromJd(jobDescription: string): string[] {
    return jobDescription
        .split(/\r?\n/)
        .flatMap((line) => line
            .trim()
            .replace(/^[-*•]\s*/, '') // remove bullet points
            .split(/\s+(?:or|and)\s+|[,;]+/) // split comma/semicolon lists and simple conjunctions
            .map((segment) => segment.trim())
        )
        .map((line) => line.replace(/^(must\s+know|must\s+have|required\s*[:\-]?|required\s*[:\-]?)/i, ''))
        .map((line) => line.trim())
        .filter((line) => line.length > 2)
        .filter((line) => !/^required documents?:?$/i.test(line)) // remove headers
        .filter((line) => !/^(skills?|documents?|requirements?):?$/i.test(line));
}

    private extractOsintSkills(osintData: any): string[] {
        const skills: string[] = [];

        try {
            // Extract from golden_records
            const goldenRecords = osintData?.golden_records || [];
            for (const record of goldenRecords) {
                // Extract platform names as skills evidence
                const platforms = record?.platforms || [];
                for (const p of platforms) {
                    if (typeof p === 'string') skills.push(p.toLowerCase());
                }
                // Extract from attributes
                const attrs = record?.attributes || {};
                const researchDomains = attrs?.research_domains || [];
                for (const d of researchDomains) {
                    if (typeof d === 'string') skills.push(d.toLowerCase());
                }
            }

            // Extract from source_details (GitHub repos, languages)
            const sourceDetails = osintData?.source_details || {};
            const githubDetails = sourceDetails?.github_octosuite;
            if (githubDetails) {
                const details = Array.isArray(githubDetails) ? githubDetails[0] : githubDetails;
                const langDist = details?.language_distribution || {};
                for (const lang of Object.keys(langDist)) {
                    skills.push(lang.toLowerCase());
                }
                const repos = details?.repos || [];
                for (const repo of repos) {
                    if (repo?.language) skills.push(repo.language.toLowerCase());
                    // Extract skills from repo names/descriptions
                    const name = (repo?.name || '').toLowerCase();
                    const desc = (repo?.description || '').toLowerCase();
                    this.extractTechFromText(name + ' ' + desc, skills);
                }
                // Extract from profile bio
                const profile = details?.profile || {};
                const bio = (profile?.bio || profile?.account?.bio || '').toLowerCase();
                this.extractTechFromText(bio, skills);
            }

            // Extract from intake resolved inputs
            const resolvedInputs = osintData?.intake?.resolved_inputs || {};
            const enrichedAccounts = osintData?.intake?.enriched_social_accounts || [];
            for (const account of enrichedAccounts) {
                if (account?.platform) skills.push(account.platform.toLowerCase());
            }

        // Extract from resume parsed by oshint (PDF text extracted server-side)
        const extractedResume = osintData?.intake?.extracted;
        if (extractedResume) {
            const resumeText = [
                ...(extractedResume.usernames || []),
                ...(extractedResume.institutions || []),
            ].join(' ').toLowerCase();
            this.extractTechFromText(resumeText, skills);
            const links = extractedResume.links || [];
            for (const link of links) {
                if (link.platform) skills.push(link.platform.toLowerCase());
            }
            // Extract from full resume text if available
            if (extractedResume.text_length > 0) {
                this.logger.log(`[jd-verify] Resume parsed by oshint: ${extractedResume.text_length} chars`);
            }
        }

        } catch (err: any) {
            this.logger.warn(`[jd-verify] Failed to extract OSINT skills: ${err?.message}`);
        }

        return [...new Set(skills.filter(s => s.length > 1))];
    }

    private extractTechFromText(text: string, skills: string[]): void {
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

        const matchesWholeWord = (keyword: string, haystack: string) => {
            const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const pattern = keyword.includes(' ')
                ? `(?<![A-Za-z0-9])${escaped.replace(/\s+/g, '\\s+')}(?![A-Za-z0-9])`
                : `(?<![A-Za-z0-9])${escaped}(?![A-Za-z0-9])`;
            return new RegExp(pattern, 'i').test(haystack);
        };

        for (const kw of techKeywords) {
            if (matchesWholeWord(kw, text)) skills.push(kw);
        }
    }

    private extractSkillsFromResumeBuffer(buffer: Buffer): string[] {
        try {
            // Try to extract text from PDF buffer (basic text extraction)
            const text = buffer.toString('utf8', 0, Math.min(buffer.length, 10000)).toLowerCase();
            const skills: string[] = [];
            this.extractTechFromText(text, skills);
            return [...new Set(skills)];
        } catch {
            return [];
        }
    }

    private isFuzzyMatch(requirement: string, skill: string): boolean {
        const normalizeWords = (text: string) =>
            text
                .toLowerCase()
                .split(/[^a-z0-9#\+]+/)
                .filter((word) => word.length > 1);

        const reqWords = normalizeWords(requirement);
        const skillWords = normalizeWords(skill);

        // Exact whole-word overlap only
        if (reqWords.some((word) => skillWords.includes(word))) return true;
        if (skillWords.some((word) => reqWords.includes(word))) return true;

        // Certificate-specific matching
        const certMatch = requirement.match(/^(\w[\w#+]*)\s+certificate$/i);
        if (certMatch) {
            const lang = certMatch[1].toLowerCase();
            return skillWords.includes(lang);
        }

        return false;
    }

    // ── Private helpers ────────────────────────────────────────────────────

    private resolveMode(
        hasResume: boolean,
        candidateEmail: string,
        candidateName: string,
    ): OsintIntakeResult['mode'] {
        if (hasResume) return 'resume';
        if (candidateName && candidateEmail) return 'name_email';
        if (candidateName) return 'name_only';
        return 'email_only';
    }

    private looksLikeResume(asset: Asset, itemDocType?: string | null): boolean {
        const haystack = `${itemDocType ?? ''} ${asset.title ?? ''} ${asset.type ?? ''}`.toLowerCase();
        return /\b(resume|résumé|cv|curriculum vitae)\b/.test(haystack);
    }

    private async resolvePlainAssetBuffer(asset: Asset): Promise<Buffer | null> {
        if (!asset.encrypted_cid) return null;
        try {
            const encryptedBuffer = await this.ipfsService.getFromIpfs(asset.encrypted_cid);
            if (!asset.wrapped_key) return encryptedBuffer;
            return this.decryptAssetBuffer(encryptedBuffer, asset.wrapped_key);
        } catch (err: any) {
            this.logger.warn(`Could not read asset ${asset.asset_id} for OSINT intake: ${err?.message || err}`);
            return null;
        }
    }

    private decryptAssetBuffer(encryptedBuffer: Buffer, wrappedKeyBase64: string): Buffer {
        const decoded = Buffer.from(wrappedKeyBase64, 'base64').toString('utf8');
        const wrappedKeyData = JSON.parse(decoded);
        const rawKeyHex: string = wrappedKeyData.ciphertext.replace('sig_locked_', '');
        const rawKeyBytes = Buffer.from(rawKeyHex, 'hex');
        const iv = encryptedBuffer.subarray(0, 12);
        const authTag = encryptedBuffer.subarray(encryptedBuffer.length - 16);
        const ciphertext = encryptedBuffer.subarray(12, encryptedBuffer.length - 16);
        const decipher = createDecipheriv('aes-256-gcm', rawKeyBytes, iv);
        decipher.setAuthTag(authTag);
        return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    }

    private resolveFilename(asset: Asset): string {
        const title = (asset.title || 'resume.pdf').trim();
        if (/\.(pdf|docx)$/i.test(title)) return title;
        const contentType = this.resolveContentType(asset);
        return `${title}.${contentType.includes('word') || contentType.includes('docx') ? 'docx' : 'pdf'}`;
    }

    private resolveContentType(asset: Asset): string {
        const type = asset.type || '';
        if (type.includes('pdf')) return 'application/pdf';
        if (type.includes('word') || type.includes('docx')) {
            return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
        }
        return 'application/pdf';
    }
}