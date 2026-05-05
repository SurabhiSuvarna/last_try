import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import * as FormData from 'form-data';
import { createDecipheriv } from 'crypto';
import { Asset } from '../assets/asset.entity';
import { IpfsService } from '../ipfs/ipfs.service';

export interface OsintIntakeResult {
    status: 'SKIPPED' | 'SUBMITTED' | 'UNAVAILABLE' | 'FAILED';
    reason?: string;
    endpoint?: string;
    mode?: 'resume' | 'name_email' | 'name_only' | 'email_only';
    result?: unknown;
}

interface IngestCandidateParams {
    candidateEmail?: string | null;
    candidateName?: string | null;
    asset?: Asset | null;
    itemDocType?: string | null;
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
            const response = await axios.post(endpoint, form, {
                headers: form.getHeaders(),
                maxBodyLength: Infinity,
                timeout: Number(process.env.OSHINT_TIMEOUT_MS || 45_000),
            });

            return {
                status: 'SUBMITTED',
                endpoint,
                mode,
                result: response.data,
            };
        } catch (err: any) {
            const status = err?.code === 'ECONNREFUSED' || err?.code === 'ENOTFOUND' ? 'UNAVAILABLE' : 'FAILED';
            const reason = err?.response?.data?.detail || err?.response?.data?.message || err?.message || 'OSINT intake failed';
            const subject = candidateEmail || candidateName;
            this.logger.warn(`OSINT intake ${status.toLowerCase()} for ${subject}: ${reason}`);
            return { status, endpoint, mode, reason };
        }
    }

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
