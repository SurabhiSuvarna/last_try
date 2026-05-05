import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import Groq from 'groq-sdk';
import { Asset } from '../assets/asset.entity';
import { User } from '../users/user.entity';
import { IpfsService } from '../ipfs/ipfs.service';
import { Certificate } from '../certificates/certificate.entity';
import { ExtractService } from '../extract/extract.service';
import { DocMetadata } from '../doc-metadata/doc-metadata.entity';
import { AiSummary } from '../ai/ai-summary.entity';

// ─── Public interfaces ────────────────────────────────────────────────────────

export interface RequirementResult {
  requirement: string;
  status: 'FULFILLED' | 'NEEDS_REVIEW' | 'NO_PROOF';
  confidence: number;
  reasoning: string;
  evidence?: string;
}

export interface VerificationAgentReport {
  candidate_email: string;
  documents_analyzed: number;
  overall_status: 'FULFILLED' | 'PARTIALLY_FULFILLED' | 'NEEDS_REVIEW' | 'INSUFFICIENT';
  overall_confidence: number;
  requirements: RequirementResult[];
  summary: string;
  escalate_to_human: boolean;
  escalation_reason?: string;
  analyzed_at: string;
}

export interface VerificationAgentReportById extends VerificationAgentReport {
  verification_id: string;
}

// ─── Internal ─────────────────────────────────────────────────────────────────

interface ResolvedMetadata {
  title: string;
  text: string;
  skills: string[];
  source: 'ai_summary' | 'cert_cache' | 'doc_metadata' | 'extracted';
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function cleanJSON(text: string): string {
  return text.replace(/```json/g, '').replace(/```/g, '').trim();
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchWithRetry(
  ipfsService: IpfsService,
  cid: string,
  retries = 3,
  delayMs = 4000,
): Promise<Buffer | null> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await ipfsService.getFromIpfs(cid);
    } catch (err: any) {
      const shouldRetry =
        err?.message?.includes('429') ||
        err?.message?.includes('ECONNRESET') ||
        err?.message?.includes('timeout');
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

async function decryptAssetBuffer(
  encryptedBuffer: Buffer,
  wrappedKeyBase64: string,
): Promise<Buffer> {
  const decoded = Buffer.from(wrappedKeyBase64, 'base64').toString('utf8');
  const wrappedKeyData = JSON.parse(decoded);
  const rawKeyHex: string = wrappedKeyData.ciphertext.replace('sig_locked_', '');
  const rawKeyBytes = Buffer.from(rawKeyHex, 'hex');
  const { createDecipheriv } = await import('crypto');
  const iv = encryptedBuffer.slice(0, 12);
  const authTag = encryptedBuffer.slice(encryptedBuffer.length - 16);
  const ciphertext = encryptedBuffer.slice(12, encryptedBuffer.length - 16);
  const decipher = createDecipheriv('aes-256-gcm', rawKeyBytes, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

function normaliseSkills(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((s) => typeof s === 'string' && s.length > 0)
    .map((s: string) => s.toLowerCase().trim());
}

function normaliseFilename(name: string): string {
  return name
    .toLowerCase()
    .replace(/_\d{10,}(\.\w+)$/, '$1')
    .trim();
}

function parseSkillsFromSummary(summaryText: string): string[] {
  const skills: string[] = [];
  const skillsSection = summaryText.match(/Key Skills:\s*([\s\S]*?)(?:\n\n|\nCertifications|$)/i);
  if (!skillsSection) return skills;
  const lines = skillsSection[1].split('\n');
  for (const line of lines) {
    const trimmed = line.replace(/^[-•*]\s*/, '').trim();
    if (trimmed.length > 1 && trimmed.length < 80) {
      skills.push(trimmed.toLowerCase());
    }
  }
  return skills;
}

// ─── Service ──────────────────────────────────────────────────────────────────

@Injectable()
export class VerificationAgentService {
  private readonly groq: Groq;

  constructor(
    @InjectRepository(Asset)
    private readonly assetRepo: Repository<Asset>,

    @InjectRepository(User)
    private readonly userRepo: Repository<User>,

    @InjectRepository(Certificate)
    private readonly certRepo: Repository<Certificate>,

    @InjectRepository(DocMetadata)
    private readonly docMetaRepo: Repository<DocMetadata>,

    @InjectRepository(AiSummary)
    private readonly aiSummaryRepo: Repository<AiSummary>,

    private readonly ipfsService: IpfsService,
    private readonly extractService: ExtractService,
  ) {
    this.groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  }

  // ── Candidate emails ───────────────────────────────────────────────────────

  async getCandidateEmails(): Promise<string[]> {
    const rows = await this.assetRepo
      .createQueryBuilder('asset')
      .select('DISTINCT asset.recipient_email', 'email')
      .where('asset.recipient_email IS NOT NULL')
      .andWhere("asset.recipient_email != ''")
      .orderBy('asset.recipient_email', 'ASC')
      .getRawMany();
    return rows.map((r) => r.email).filter(Boolean);
  }

  // ── Analyse by email ───────────────────────────────────────────────────────

  async analyzeByEmail(
    candidateEmail: string,
    requirementsText: string,
  ): Promise<VerificationAgentReport> {

    // ── Tier 0: ai_summaries table ────────────────────────────────────────────
    const aiSummaryMeta = await this.resolveFromAiSummary(candidateEmail);

    if (aiSummaryMeta) {
      console.log(
        `[VerificationAgent] ✓ Tier-0 ai_summary for ${candidateEmail} — ` +
        `${aiSummaryMeta.text.length} chars, ${aiSummaryMeta.skills.length} skills`,
      );
      const requirements = await this.parseRequirements(requirementsText);
      const results = await this.evaluateRequirements(
        requirements,
        aiSummaryMeta.text,
        aiSummaryMeta.skills,
      );
      return this.buildReport(candidateEmail, 1, results);
    }

    // ── Tier 1–3: fallback to asset-based extraction ──────────────────────────
    console.log(
      `[VerificationAgent] No ai_summary for ${candidateEmail} — falling back to asset extraction`,
    );

    const assets = await this.fetchAllAssetsForEmail(candidateEmail);

    if (!assets.length) {
      return this.insufficientReport(
        candidateEmail, 0,
        `No documents found for ${candidateEmail}.`,
        `Candidate ${candidateEmail} has not uploaded any documents.`,
      );
    }

    const resolved: ResolvedMetadata[] = [];
    let ipfsFetchCount = 0;

    for (const asset of assets) {
      try {
        const result = await this.resolveMetadata(asset, ipfsFetchCount > 0);
        if (result) {
          if (result.source === 'extracted') ipfsFetchCount++;
          resolved.push(result);
        }
      } catch (err: any) {
        console.warn(
          `[VerificationAgent] resolveMetadata failed for "${asset.title}": ${err?.message}`,
        );
      }
    }

    console.log(
      `[VerificationAgent] Resolved ${resolved.length}/${assets.length} ` +
      `(cert_cache: ${resolved.filter((r) => r.source === 'cert_cache').length}, ` +
      `doc_metadata: ${resolved.filter((r) => r.source === 'doc_metadata').length}, ` +
      `extracted: ${resolved.filter((r) => r.source === 'extracted').length})`,
    );

    if (!resolved.length) {
      return this.insufficientReport(
        candidateEmail, assets.length,
        `Found ${assets.length} document(s) but could not read metadata. Try again shortly.`,
        'Metadata resolution failed for all documents.',
      );
    }

    const requirements = await this.parseRequirements(requirementsText);
    const combinedText = resolved.map((d) => `=== ${d.title} ===\n${d.text}`).join('\n\n');
    const allSkills = [...new Set(resolved.flatMap((d) => d.skills))];

    const results = await this.evaluateRequirements(requirements, combinedText, allSkills);
    return this.buildReport(candidateEmail, resolved.length, results);
  }

  async analyzeAssets(
    candidateEmail: string,
    requirementsText: string,
    assets: Asset[],
  ): Promise<VerificationAgentReport> {
    if (!assets.length) {
      return this.insufficientReport(
        candidateEmail,
        0,
        `No submitted documents found for ${candidateEmail}.`,
        `Candidate ${candidateEmail} has not submitted any readable documents for this request.`,
      );
    }

    const resolved: ResolvedMetadata[] = [];
    let ipfsFetchCount = 0;

    for (const asset of assets) {
      try {
        const result = await this.resolveMetadata(asset, ipfsFetchCount > 0);
        if (result) {
          if (result.source === 'extracted') ipfsFetchCount++;
          resolved.push(result);
        }
      } catch (err: any) {
        console.warn(
          `[VerificationAgent] invite asset metadata failed for "${asset.title}": ${err?.message}`,
        );
      }
    }

    if (!resolved.length) {
      return this.insufficientReport(
        candidateEmail,
        assets.length,
        `Found ${assets.length} submitted document(s) but could not read metadata.`,
        'Metadata resolution failed for submitted documents.',
      );
    }

    const requirements = await this.parseRequirements(requirementsText);
    const combinedText = resolved.map((d) => `=== ${d.title} ===\n${d.text}`).join('\n\n');
    const allSkills = [...new Set(resolved.flatMap((d) => d.skills))];

    const results = await this.evaluateRequirements(requirements, combinedText, allSkills);
    return this.buildReport(candidateEmail, resolved.length, results);
  }

  // ── Analyse by verification ID ─────────────────────────────────────────────

  async analyzeById(verificationId: string): Promise<VerificationAgentReportById> {
    const { Verification } = await import('../verifications/verification.entity');
    const verRepo = this.assetRepo.manager.getRepository(Verification);
    const verification = await verRepo.findOne({ where: { verification_id: verificationId } });
    if (!verification) throw new NotFoundException(`Verification ${verificationId} not found`);

    const requirementsText =
      (verification as any).description || 'Verify the uploaded document is authentic and valid';
    const report = await this.analyzeByEmail(verification.requester_email, requirementsText);
    return { ...report, verification_id: verificationId };
  }

  // ── Tier 0: ai_summaries lookup ────────────────────────────────────────────

  private async resolveFromAiSummary(email: string): Promise<ResolvedMetadata | null> {
    try {
      const row = await this.aiSummaryRepo.findOne({
        where: { email },
        order: { updated_at: 'DESC' } as any,
      });
      if (!row?.summary || row.summary.length < 20) return null;
      const skills = parseSkillsFromSummary(row.summary);
      console.log(
        `[VerificationAgent] ai_summary found for ${email}: ` +
        `certificate_count=${row.certificate_count}, skills=${JSON.stringify(skills)}`,
      );
      return {
        title: 'AI Profile Summary',
        text: row.summary,
        skills,
        source: 'ai_summary',
      };
    } catch (err: any) {
      console.warn(`[VerificationAgent] ai_summary lookup failed for ${email}: ${err?.message}`);
      return null;
    }
  }

  // ── Tier 1–3: per-asset metadata resolution ────────────────────────────────

  private async resolveMetadata(asset: Asset, addDelay = false): Promise<ResolvedMetadata | null> {

    // Tier 1: certificate.metadata
    if (asset.asset_id) {
      try {
        const cert = await this.certRepo.findOne({ where: { asset_id: asset.asset_id } });
        if (cert?.metadata) {
          const meta = cert.metadata as Record<string, any>;
          const text: string = meta.extracted_text ?? meta.extractedText ?? '';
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
      } catch (err: any) {
        console.warn(`[VerificationAgent] cert lookup failed for "${asset.title}": ${err?.message}`);
      }
    }

    // Tier 2: doc_metadata table
    try {
      const docMeta = await this.docMetaRepo.findOne({ where: { document_id: asset.asset_id } });
      if (docMeta?.extracted_text && docMeta.extracted_text.length > 20) {
        console.log(`[VerificationAgent] ✓ doc_metadata "${asset.title}" (${docMeta.extracted_text.length} chars)`);
        return {
          title: asset.title,
          text: docMeta.extracted_text,
          skills: normaliseSkills(docMeta.skills),
          source: 'doc_metadata',
        };
      }
    } catch (err: any) {
      console.warn(`[VerificationAgent] doc_metadata lookup failed for "${asset.title}": ${err?.message}`);
    }

    // Tier 3: IPFS extraction
    if (!asset.encrypted_cid) return null;
    if (addDelay) await sleep(2000);
    console.log(`[VerificationAgent] Tier-3 extracting "${asset.title}" from Pinata…`);

    try {
      const encryptedBuffer = await fetchWithRetry(this.ipfsService, asset.encrypted_cid);
      if (!encryptedBuffer?.length) return null;

      let fileBuffer: Buffer = encryptedBuffer;
      if (asset.wrapped_key) {
        try {
          fileBuffer = await decryptAssetBuffer(encryptedBuffer, asset.wrapped_key);
        } catch (err: any) {
          console.warn(`[VerificationAgent] Decryption failed for "${asset.title}": ${err?.message}`);
          return null;
        }
      }

      const mime = this.detectMime(fileBuffer);
      if (!mime) return null;

      const syntheticFile: Express.Multer.File = {
        fieldname: 'file',
        originalname: asset.title || 'document',
        encoding: '7bit',
        mimetype: mime,
        buffer: fileBuffer,
        size: fileBuffer.length,
        stream: null as any,
        destination: '',
        filename: '',
        path: '',
      };

      const result = await this.extractService.extractCertificate(syntheticFile);
      const extractedText = result?.extractedText ?? '';
      if (extractedText.length <= 20) return null;

      const skills = await this.extractSkillsFromText(extractedText);
      await this.persistDocMetadata(asset, extractedText, skills);

      console.log(`[VerificationAgent] ✓ Extracted "${asset.title}" — ${extractedText.length} chars, ${skills.length} skills`);
      return { title: asset.title, text: extractedText, skills, source: 'extracted' };
    } catch (err: any) {
      console.warn(`[VerificationAgent] Tier-3 failed for "${asset.title}": ${err?.message}`);
      return null;
    }
  }

  // ── Persist to doc_metadata ────────────────────────────────────────────────

  private async persistDocMetadata(
    asset: Asset,
    extractedText: string,
    skills: string[],
  ): Promise<void> {
    try {
      const existing = await this.docMetaRepo.findOne({ where: { document_id: asset.asset_id } });
      const payload: Partial<DocMetadata> = {
        document_id: asset.asset_id,
        owner_email: asset.recipient_email ?? '',
        title: asset.title ?? '',
        extracted_text: extractedText,
        skills,
        confidence_score: 0.9,
      };
      if (existing) {
        await this.docMetaRepo.save({ ...existing, ...payload });
      } else {
        await this.docMetaRepo.save(this.docMetaRepo.create(payload));
      }
    } catch (err: any) {
      console.warn(`[VerificationAgent] Failed to persist doc_metadata for "${asset.title}": ${err?.message}`);
    }
  }

  // ── Skill extraction via LLM ───────────────────────────────────────────────

  private async extractSkillsFromText(text: string): Promise<string[]> {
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
      const raw = response.choices[0]?.message?.content ?? '[]';
      const parsed = JSON.parse(cleanJSON(raw));
      return Array.isArray(parsed) ? parsed.map((s: string) => s.toLowerCase().trim()) : [];
    } catch {
      return [];
    }
  }

  // ── Asset fetching ─────────────────────────────────────────────────────────

  private async fetchAllAssetsForEmail(email: string): Promise<Asset[]> {
    const assetMap = new Map<string, Asset>();

    const byEmail = await this.assetRepo.find({
      where: { recipient_email: email },
      order: { created_at: 'DESC' },
    });
    byEmail.forEach((a) => assetMap.set(a.asset_id, a));

    const user = await this.userRepo.findOne({ where: { email } });
    if (user?.wallet_address) {
      const byWallet = await this.assetRepo
        .createQueryBuilder('asset')
        .where('LOWER(asset.owner_id) = :wallet', { wallet: user.wallet_address.toLowerCase() })
        .orderBy('asset.created_at', 'DESC')
        .getMany();
      byWallet.forEach((a) => assetMap.set(a.asset_id, a));
    }

    const byCid = new Map<string, Asset>();
    for (const asset of assetMap.values()) {
      if (asset.encrypted_cid && !byCid.has(asset.encrypted_cid)) {
        byCid.set(asset.encrypted_cid, asset);
      }
    }

    const byNormName = new Map<string, Asset>();
    for (const asset of byCid.values()) {
      const normName = normaliseFilename(asset.title ?? '');
      if (!byNormName.has(normName)) {
        byNormName.set(normName, asset);
      } else {
        const existing = byNormName.get(normName)!;
        const existingDate = existing.created_at ? new Date(existing.created_at).getTime() : 0;
        const assetDate = asset.created_at ? new Date(asset.created_at).getTime() : 0;
        if (assetDate > existingDate) byNormName.set(normName, asset);
      }
    }

    const all = Array.from(byNormName.values());
    if (!all.length) return [];

    let cachedIds = new Set<string>();
    try {
      const existingDocMeta = await this.docMetaRepo
        .createQueryBuilder('dm')
        .select('dm.document_id')
        .where('dm.document_id IN (:...ids)', { ids: all.map((a) => a.asset_id) })
        .andWhere("dm.extracted_text IS NOT NULL AND dm.extracted_text != ''")
        .getMany();
      cachedIds = new Set(existingDocMeta.map((dm) => dm.document_id));
    } catch { /* non-fatal */ }

    all.sort((a, b) => {
      const aCached = cachedIds.has(a.asset_id) ? 0 : 1;
      const bCached = cachedIds.has(b.asset_id) ? 0 : 1;
      return aCached - bCached;
    });

    return all;
  }

  // ── Requirement parsing ────────────────────────────────────────────────────

  private async parseRequirements(description: string): Promise<string[]> {
    if (!description.trim()) return ['Verify the uploaded document is authentic and valid'];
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
    const raw = response.choices[0]?.message?.content ?? '[]';
    try {
      const parsed = JSON.parse(cleanJSON(raw));
      if (Array.isArray(parsed) && parsed.length) return parsed;
    } catch { /* fall through */ }
    return [description];
  }

  // ── Requirement evaluation ─────────────────────────────────────────────────

  private async evaluateRequirements(
    requirements: string[],
    documentText: string,
    allSkills: string[],
  ): Promise<RequirementResult[]> {
    return Promise.all(
      requirements.map((req) => this.evaluateSingleRequirement(req, documentText, allSkills)),
    );
  }

  private async evaluateSingleRequirement(
    requirement: string,
    documentText: string,
    allSkills: string[],
  ): Promise<RequirementResult> {
    const reqLower = requirement.toLowerCase();

    const matchedSkill = allSkills.find((skill) => {
      if (skill.length < 3) return false;
      if (reqLower.includes(skill)) return true;
      const words = skill.split(' ');
      return (
        words.length > 1 &&
        words.every((w) => w.length > 2 && reqLower.includes(w))
      );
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

      const raw = response.choices[0]?.message?.content ?? '{}';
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
    } catch {
      return {
        requirement,
        status: 'NEEDS_REVIEW',
        confidence: 0.5,
        reasoning: 'Could not evaluate — manual review needed.',
      };
    }
  }

  // ── Report builder ─────────────────────────────────────────────────────────

  private buildReport(
    candidateEmail: string,
    documentsAnalyzed: number,
    results: RequirementResult[],
  ): VerificationAgentReport {
    const fulfilled = results.filter((r) => r.status === 'FULFILLED');
    const needsReview = results.filter((r) => r.status === 'NEEDS_REVIEW');
    const noProof = results.filter((r) => r.status === 'NO_PROOF');

    let overall_status: VerificationAgentReport['overall_status'];
    if (fulfilled.length === results.length) overall_status = 'FULFILLED';
    else if (fulfilled.length > 0 && needsReview.length === 0 && noProof.length === 0) overall_status = 'FULFILLED';
    else if (fulfilled.length > 0) overall_status = 'PARTIALLY_FULFILLED';
    else if (needsReview.length > 0) overall_status = 'NEEDS_REVIEW';
    else overall_status = 'INSUFFICIENT';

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
      summary:
        `Analyzed profile for ${candidateEmail}. ` +
        `${results.length} requirement(s) checked: ${fulfilled.length} fulfilled, ` +
        `${needsReview.length} need review, ${noProof.length} have no proof. ` +
        (escalate_to_human ? 'Human review recommended.' : 'All requirements satisfied.'),
      escalate_to_human,
      escalation_reason,
      analyzed_at: new Date().toISOString(),
    };
  }

  private insufficientReport(
    email: string,
    docs: number,
    summary: string,
    reason: string,
  ): VerificationAgentReport {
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

  private detectMime(buf: Buffer): string | null {
    if (buf.length < 4) return null;
    const hex = buf.slice(0, 4).toString('hex');
    if (hex === '25504446') return 'application/pdf';
    if (hex.startsWith('ffd8ff')) return 'image/jpeg';
    if (hex === '89504e47') return 'image/png';
    return null;
  }
}
