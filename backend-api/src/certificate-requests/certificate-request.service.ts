import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CertificateRequest } from './certificate-request.entity';
import { CreateRequestDto } from './dto/create-request.dto';
import { MailerService } from './mailer.service';
import { User } from '../users/user.entity';  // ← ADD

@Injectable()
export class CertificateRequestService {
  constructor(
    @InjectRepository(CertificateRequest)
    private readonly reqRepo: Repository<CertificateRequest>,
    @InjectRepository(User)                  // ← ADD
    private readonly userRepo: Repository<User>,  // ← ADD
    private readonly mailer: MailerService,
  ) {}

  async create(dto: CreateRequestDto): Promise<CertificateRequest> {
    // ── Resolve real email if wallet-formatted ──────────────────────────────
    let requesterEmail = dto.requester_email;
    if (requesterEmail.endsWith('@wallet.certisure')) {
      const walletAddress = requesterEmail.replace('@wallet.certisure', '');
      const user = await this.userRepo.findOne({
        where: { wallet_address: walletAddress }
      });
      if (user?.email && !user.email.endsWith('@wallet.certisure')) {
        requesterEmail = user.email;
      }
    }
    // ────────────────────────────────────────────────────────────────────────

    const record = this.reqRepo.create({
      requester_fullname: dto.requester_fullname,
      requester_email: requesterEmail,  // ← use resolved email
      issuer_email: dto.issuer_email,
      description: dto.description,
      asset_id: dto.asset_id ?? null,
      status: 'PENDING',
    });

    return await this.reqRepo.save(record);
  }
  // ... rest unchanged

  async listByIssuerEmail(issuerEmail: string): Promise<CertificateRequest[]> {
    return this.reqRepo.find({
      where: { issuer_email: issuerEmail },
      order: { created_at: 'DESC' },
    });
  }

  async listByRequesterEmail(requesterEmail: string): Promise<CertificateRequest[]> {
    return this.reqRepo.find({
      where: { requester_email: requesterEmail },
      order: { created_at: 'DESC' },
    });
  }

  async update(
    requestId: string,
    data: Partial<{ status: 'PENDING' | 'APPROVED' | 'REJECTED'; description: string }>,
  ): Promise<CertificateRequest | null> {
    const record = await this.reqRepo.findOne({ where: { request_id: requestId } });
    if (!record) return null;

    if (data.status) record.status = data.status;
    if (typeof data.description === 'string') record.description = data.description;

    const saved = await this.reqRepo.save(record);

    // Notify requester on status change
    if (data.status === 'APPROVED') {
      await this.mailer.send(
        saved.requester_email,
        'Your Certificate Request was Approved — Certisure',
        `
          <div style="font-family: sans-serif; max-width: 600px;">
            <h2>Certificate Request Approved ✅</h2>
            <p>Hello ${saved.requester_fullname},</p>
            <p>Your certificate request has been <strong>approved</strong> by the issuer.</p>
            <p>They will issue the certificate shortly. You will receive another email when it's ready.</p>
          </div>
        `,
      );
    } else if (data.status === 'REJECTED') {
      await this.mailer.send(
        saved.requester_email,
        'Your Certificate Request was Rejected — Certisure',
        `
          <div style="font-family: sans-serif; max-width: 600px;">
            <h2>Certificate Request Rejected ❌</h2>
            <p>Hello ${saved.requester_fullname},</p>
            <p>Unfortunately, your certificate request has been <strong>rejected</strong> by the issuer.</p>
            <p><strong>Description:</strong> ${saved.description}</p>
          </div>
        `,
      );
    }

    return saved;
  }

  async remove(requestId: string): Promise<boolean> {
    const record = await this.reqRepo.findOne({ where: { request_id: requestId } });
    if (!record) return false;
    await this.reqRepo.remove(record);
    return true;
  }
}