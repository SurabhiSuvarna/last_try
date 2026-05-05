import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Verification } from './verification.entity';
import { CreateVerificationDto } from './dto/create-verification.dto';
import { MailerService } from '../certificate-requests/mailer.service';

@Injectable()
export class VerificationService {
  constructor(
    @InjectRepository(Verification)
    private readonly repo: Repository<Verification>,
    private readonly mailer: MailerService,
  ) {}

  // async create(dto: CreateVerificationDto): Promise<Verification> {
  //   const v = this.repo.create({
  //     request_id: dto.request_id ?? null,
  //     asset_id: dto.asset_id ?? null,
  //     issuer_email: dto.issuer_email,
  //     requester_email: dto.requester_email,
  //     // requester_fullname: dto.requester_fullname ?? null,
  //     //description: dto.description ?? null,
  //     status: 'SENT',
  //   });
  //   return await this.repo.save(v);
  // }


  async create(dto: CreateVerificationDto): Promise<Verification> {
  const v = this.repo.create({
    request_id: dto.request_id ?? null,
    asset_id: dto.asset_id ?? null,
    issuer_email: dto.issuer_email,
    requester_email: dto.requester_email,
    status: 'SENT',
  });
  const saved = await this.repo.save(v);

  // ← Notify ISSUER that someone wants verification
  await this.mailer.send(
    saved.issuer_email,
    'Certificate Verification Request — Certisure',
    `
      <div style="font-family: sans-serif; max-width: 600px;">
        <h2>New Verification Request 🔍</h2>
        <p>Hello,</p>
        <p><strong>${saved.requester_email}</strong> has requested you to verify their certificate on Certisure.</p>
        <p>Please log in to your issuer dashboard to review and approve or reject the request.</p>
        <p style="margin: 24px 0;">
          <a href="${process.env.APP_URL || 'http://localhost:5173'}/issuer/dashboard"
             style="display:inline-block;padding:12px 28px;background:#6366f1;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;border-radius:8px;">
            Go to Dashboard →
          </a>
        </p>
      </div>
    `
  );

  return saved;
}
  async listByIssuerEmail(issuerEmail: string): Promise<Verification[]> {
    return this.repo.find({
      where: { issuer_email: issuerEmail },
      order: { created_at: 'DESC' },
    });
  }

  async listByRequesterEmail(requesterEmail: string): Promise<Verification[]> {
    return this.repo.find({
      where: { requester_email: requesterEmail },
      order: { created_at: 'DESC' },
    });
  }

  async updateStatus(
    id: string,
    status: 'SENT' | 'PENDING' | 'VERIFIED' | 'REJECTED',
  ): Promise<Verification | null> {
    const v = await this.repo.findOne({ where: { verification_id: id } });
    if (!v) return null;
    v.status = status;
    const saved = await this.repo.save(v);

   if (status === 'VERIFIED') {
  await this.mailer.send(
    saved.requester_email,
    'Certificate Verified — Certisure',
    `
      <div style="font-family: sans-serif; max-width: 600px;">
        <h2>Certificate Verified ✅</h2>
        <p>Hello,</p>
        <p>Your certificate has been <strong>verified</strong> by the issuer on Certisure.</p>
      </div>
    `,
  );
} else if (status === 'REJECTED') {
      await this.mailer.send(
        saved.requester_email,
        'Certificate Verification Rejected — Certisure',
        `
          <div style="font-family: sans-serif; max-width: 600px;">
            <h2>Verification Rejected ❌</h2>
            <p>Hello,</p>
            <p>Your certificate verification request has been <strong>rejected</strong> by the issuer.</p>
          </div>
        `,
      );
    }

    return saved;
  }

  async markViewed(id: string): Promise<Verification | null> {
    const v = await this.repo.findOne({ where: { verification_id: id } });
    if (!v) return null;
    v.status = v.status === 'SENT' ? 'PENDING' : v.status;
    v.updated_at = new Date();
    return await this.repo.save(v);
  }

  async remove(id: string): Promise<boolean> {
    const v = await this.repo.findOne({ where: { verification_id: id } });
    if (!v) return false;
    await this.repo.remove(v);
    return true;
  }

  async remind(id: string): Promise<boolean> {
    const v = await this.repo.findOne({ where: { verification_id: id } });
    if (!v) return false;
    await this.mailer.send(
      v.issuer_email,
      'Verification Reminder — Certisure',
      `
        <div style="font-family: sans-serif; max-width: 600px;">
          <h2>Verification Reminder</h2>
          <p>Hello,</p>
          <p>This is a reminder for a pending certificate <strong>verification</strong> on Certisure.</p>
          <p><strong>Requester:</strong> ${v.requester_email}</p>
        </div>
      `,
    );
    return true;
  }
}