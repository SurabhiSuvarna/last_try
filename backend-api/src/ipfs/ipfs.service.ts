
import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import axios from 'axios';
import * as FormData from 'form-data';
import { Repository } from 'typeorm';
import { Asset } from '../assets/asset.entity';
import { randomBytes } from 'crypto';
import { MailerService } from '../certificate-requests/mailer.service';

@Injectable()
export class IpfsService {
  private pinataJwt = process.env.PINATA_JWT;
  private gateway =
    process.env.PINATA_GATEWAY || 'https://gateway.pinata.cloud/ipfs';

  constructor(
    @InjectRepository(Asset)
    private readonly assetRepo: Repository<Asset>,
    private readonly mailer: MailerService,
  ) {}

  async getFromIpfs(cid: string): Promise<Buffer> {
    try {
      const res = await axios.get(`${this.gateway}/${cid}`, {
        responseType: 'arraybuffer',
      });
      return Buffer.from(res.data);
    } catch (err: any) {
      console.error('Pinata fetch error:', err?.message || err);
      throw new InternalServerErrorException(
        `Failed to fetch from Pinata: ${err?.message || err}`,
      );
    }
  }

  private generateShareToken(): string {
    return randomBytes(32).toString('hex');
  }

  private async uploadToIpfs(buffer: Buffer, filename = 'file.bin'): Promise<string> {
    try {
      if (!this.pinataJwt) {
        throw new Error('PINATA_JWT not set in environment');
      }
      const form = new FormData();
      form.append('file', buffer, { filename });
      const res = await axios.post(
        'https://api.pinata.cloud/pinning/pinFileToIPFS',
        form,
        {
          headers: {
            ...form.getHeaders(),
            Authorization: `Bearer ${this.pinataJwt}`,
          },
          maxBodyLength: Infinity,
        },
      );
      return res.data.IpfsHash;
    } catch (err: any) {
      console.error('Pinata upload error:', err?.message || err);
      throw new InternalServerErrorException(
        `Pinata upload failed: ${err?.message || err}`,
      );
    }
  }

  async storeEncryptedAsset(params: {
    owner_id: string;
    buffer: Buffer;
    title: string;
    type?: string;
    content_hash?: string;
    assigned_nominee_id?: string;
    asset_id?: string;
    wrapped_key?: string;
    recipient_email?: string;
    request_id?: string;
    skip_ready_email?: boolean;
  }) {
    try {
      const cid = await this.uploadToIpfs(params.buffer, params.title);

      // ── Update existing asset ─────────────────────────────────────────────
      if (params.asset_id) {
        const existing = await this.assetRepo.findOne({
          where: { asset_id: params.asset_id },
        });
        if (!existing) throw new InternalServerErrorException('Asset not found');

        existing.encrypted_cid = cid;
        if (params.content_hash) existing.content_hash = params.content_hash;
        if (params.wrapped_key) existing.wrapped_key = params.wrapped_key;
        if (params.recipient_email) existing.recipient_email = params.recipient_email;
        if (params.request_id) (existing as any).request_id = params.request_id;

        return await this.assetRepo.save(existing) as unknown as Asset;
      }

      // ── Create new asset ──────────────────────────────────────────────────
      const shareToken = this.generateShareToken();

      const asset = this.assetRepo.create({
        owner_id: params.owner_id,
        title: params.title,
        type: params.type ?? null,
        encrypted_cid: cid,
        content_hash: params.content_hash ?? null,
        assigned_nominee_id: params.assigned_nominee_id ?? null,
        share_token: shareToken,
        wrapped_key: params.wrapped_key ?? null,
        recipient_email: params.recipient_email ?? null,
        request_id: params.request_id ?? null,
      } as any);

      const savedAsset = await this.assetRepo.save(asset) as unknown as Asset;

      // ── Send "certificate ready" email ────────────────────────────────────
      // skip_ready_email=true → non-issuer uploading for verification, no email
      // skip_ready_email=false/undefined → issuer uploading for requester, send email
      if (
        params.recipient_email &&
        !params.recipient_email.endsWith('@wallet.certisure') &&
        params.recipient_email.includes('@') &&
        !params.skip_ready_email
      ) {
        const appUrl = process.env.APP_URL || 'http://localhost:5173';
        const certLink = `${appUrl}/view/${savedAsset.share_token}`;

        console.log('[storeEncryptedAsset] Sending certificate email to:', params.recipient_email);
        console.log('[storeEncryptedAsset] Certificate link:', certLink);

        try {
          await this.mailer.send(
            params.recipient_email,
            'Your Certificate is Ready — Certisure',
            `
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
            `
          );
        } catch (mailErr) {
          console.error('[storeEncryptedAsset] Failed to send certificate email:', mailErr);
        }
      } else if (params.skip_ready_email) {
        console.log('[storeEncryptedAsset] Skipping ready email — non-issuer verification upload');
      }

      return savedAsset;
    } catch (err) {
      console.error('Store encrypted asset error:', err);
      throw new InternalServerErrorException('Failed to store encrypted asset');
    }
  }

  async checkConnection() {
    try {
      if (!this.pinataJwt) {
        return { connected: false, error: 'PINATA_JWT not set' };
      }
      const res = await axios.get(
        'https://api.pinata.cloud/data/testAuthentication',
        { headers: { Authorization: `Bearer ${this.pinataJwt}` } },
      );
      return { connected: true, message: res.data.message };
    } catch (err: any) {
      return { connected: false, error: err?.message || 'Pinata connection failed' };
    }
  }
}