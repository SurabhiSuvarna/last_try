import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

export interface InviteEmailPayload {
  to: string;
  templateName: string;
  requiredDocs: string[];
  inviteToken: string;
  orgName?: string;
  appUrl?: string;
}

export interface DirectShareEmailPayload {
  to: string;
  sharedByEmail: string;
  documentTitles: string[];
  accessLink: string;
  accessKey: string;
  expiresAt: string;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter: Transporter;
  private readonly appUrl: string;
  private readonly fromAddress: string;
  private readonly enabled: boolean;

  constructor() {
    const sendgridKey = process.env.SENDGRID_API_KEY?.trim();
    const smtpHost = process.env.SMTP_HOST?.trim();
    const smtpUser = process.env.SMTP_USER?.trim();
    const smtpPass = process.env.SMTP_PASS?.trim();
    const smtpPortRaw = process.env.SMTP_PORT?.trim();
    const smtpSecureRaw = process.env.SMTP_SECURE?.trim();

    const smtpPort = Number(smtpPortRaw || 587);
    const smtpSecure = normalizeEnvBoolean(smtpSecureRaw);

    this.appUrl = process.env.APP_URL ?? 'http://localhost:5173';
    this.fromAddress =
      process.env.EMAIL_FROM?.trim() ||
      process.env.SMTP_FROM?.trim() ||
      'Certisure <noreply@certisure.com>';

    if (sendgridKey) {
      this.enabled = true;
      this.transporter = nodemailer.createTransport({
        host: 'smtp.sendgrid.net',
        port: 587,
        secure: false,
        auth: {
          user: 'apikey',
          pass: sendgridKey,
        },
      });
      this.logger.log('Email transport ready → SendGrid SMTP');
      return;
    }

    if (smtpHost && smtpUser && smtpPass) {
      this.enabled = true;
      this.transporter = nodemailer.createTransport({
        host: smtpHost,
        port: Number.isFinite(smtpPort) && smtpPort > 0 ? smtpPort : 587,
        secure: smtpSecure,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });
      this.logger.log('Email transport ready → SMTP');
      return;
    }

    this.enabled = false;
    this.logger.warn('Email is not configured — emails will be logged to console only');
    this.transporter = null as any;
  }

  async sendInviteEmail(payload: InviteEmailPayload): Promise<boolean> {
    const { to, templateName, requiredDocs, inviteToken, orgName, appUrl } = payload;
    const baseAppUrl = this.resolveFrontendBaseUrl(appUrl);
    const inviteLink = `${baseAppUrl}/request/${inviteToken}`;

    const subject = `Document Request: ${templateName}`;
    const html = this.buildInviteHtml({ templateName, requiredDocs, inviteLink, orgName });

    if (!this.enabled) {
      this.logger.log(`[EMAIL STUB] To: ${to} | Subject: ${subject} | Link: ${inviteLink}`);
      return true;
    }

    try {
      const info = await this.transporter.sendMail({
        from: this.fromAddress,
        to,
        subject,
        html,
      });
      this.logger.log(`Email sent to ${to} — messageId: ${info.messageId}`);
      return true;
    } catch (err) {
      this.logger.error(`Failed to send email to ${to}:`, err);
      return false;
    }
  }

  async sendDirectShareEmail(payload: DirectShareEmailPayload): Promise<boolean> {
    const subject = `Secure Document Share from ${payload.sharedByEmail}`;
    const html = this.buildDirectShareHtml(payload);

    if (!this.enabled) {
      this.logger.log(
        `[EMAIL STUB] To: ${payload.to} | Subject: ${subject} | Link: ${payload.accessLink} | AccessKey: ${payload.accessKey}`,
      );
      return true;
    }

    try {
      const info = await this.transporter.sendMail({
        from: this.fromAddress,
        to: payload.to,
        subject,
        html,
      });
      this.logger.log(`Direct share email sent to ${payload.to} — messageId: ${info.messageId}`);
      return true;
    } catch (err) {
      this.logger.error(`Failed to send direct share email to ${payload.to}:`, err);
      return false;
    }
  }

  private resolveFrontendBaseUrl(appUrl?: string): string {
    const configuredFrontend = process.env.FRONTEND_URL?.trim();
    const candidate = appUrl?.trim();
    const fallback = this.appUrl.trim();

    return (configuredFrontend || candidate || fallback).replace(/\/+$/, '');
  }

  private buildInviteHtml(data: {
    templateName: string;
    requiredDocs: string[];
    inviteLink: string;
    orgName?: string;
  }): string {
    const docList = data.requiredDocs
      .map(
        (d) =>
          `<tr><td style="padding:6px 12px;font-size:14px;color:#374151;border-bottom:1px solid #f3f4f6;">📄 ${d}</td></tr>`,
      )
      .join('');

    return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;padding:40px 20px;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;box-shadow:0 1px 3px rgba(0,0,0,0.08);overflow:hidden;">
        
        <!-- Header -->
        <tr>
          <td style="background:linear-gradient(135deg,#6366f1,#8b5cf6);padding:32px 40px;text-align:center;">
            <h1 style="margin:0;font-size:20px;font-weight:700;color:#ffffff;letter-spacing:-0.3px;">
              🔒 Certisure
            </h1>
            <p style="margin:8px 0 0;font-size:13px;color:rgba(255,255,255,0.85);">
              Secure Document Verification
            </p>
          </td>
        </tr>

        <!-- Body -->
        <tr>
          <td style="padding:32px 40px;">
            <h2 style="margin:0 0 8px;font-size:18px;font-weight:600;color:#111827;">
              Document Request
            </h2>
            <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#6b7280;">
              ${data.orgName ? `<strong>${data.orgName}</strong> has` : 'An organization has'} 
              requested you to submit the following documents for
              <strong style="color:#111827;">${data.templateName}</strong>.
            </p>

            <!-- Document list -->
            <table width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;border-radius:8px;border:1px solid #e5e7eb;margin-bottom:24px;">
              <tr>
                <td style="padding:10px 12px;font-size:12px;font-weight:600;color:#6b7280;text-transform:uppercase;letter-spacing:0.5px;border-bottom:1px solid #e5e7eb;">
                  Required Documents
                </td>
              </tr>
              ${docList}
            </table>

            <!-- CTA -->
            <table width="100%" cellpadding="0" cellspacing="0">
              <tr><td align="center" style="padding:4px 0 16px;">
                <a href="${data.inviteLink}" 
                   style="display:inline-block;padding:12px 32px;background:linear-gradient(135deg,#6366f1,#8b5cf6);color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;border-radius:8px;box-shadow:0 2px 8px rgba(99,102,241,0.35);">
                  Submit Documents →
                </a>
              </td></tr>
            </table>

            <p style="margin:16px 0 0;font-size:12px;color:#9ca3af;line-height:1.5;">
              If the button doesn't work, copy and paste this link into your browser:<br>
              <a href="${data.inviteLink}" style="color:#6366f1;word-break:break-all;">${data.inviteLink}</a>
            </p>
          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td style="padding:20px 40px;border-top:1px solid #f3f4f6;text-align:center;">
            <p style="margin:0;font-size:11px;color:#9ca3af;">
              This email was sent by Certisure on behalf of a verified organization.<br>
              If you did not expect this request, you can safely ignore this email.
            </p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
  }

  private buildDirectShareHtml(data: DirectShareEmailPayload): string {
    const docList = data.documentTitles
      .map(
        (title) =>
          `<tr><td style="padding:6px 12px;font-size:14px;color:#374151;border-bottom:1px solid #f3f4f6;">📄 ${title}</td></tr>`,
      )
      .join('');

    return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;padding:40px 20px;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;box-shadow:0 1px 3px rgba(0,0,0,0.08);overflow:hidden;">
        <tr>
          <td style="background:linear-gradient(135deg,#2563eb,#0ea5e9);padding:28px 36px;text-align:center;">
            <h1 style="margin:0;font-size:20px;font-weight:700;color:#ffffff;letter-spacing:-0.3px;">
              Certisure Secure Share
            </h1>
          </td>
        </tr>

        <tr>
          <td style="padding:28px 36px;">
            <h2 style="margin:0 0 10px;font-size:18px;font-weight:600;color:#111827;">Temporary Document Access</h2>
            <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#4b5563;">
              <strong>${data.sharedByEmail}</strong> shared documents with you through a temporary protected link.
            </p>

            <table width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;border-radius:8px;border:1px solid #e5e7eb;margin-bottom:18px;">
              <tr>
                <td style="padding:10px 12px;font-size:12px;font-weight:600;color:#6b7280;text-transform:uppercase;letter-spacing:0.5px;border-bottom:1px solid #e5e7eb;">
                  Shared Documents
                </td>
              </tr>
              ${docList}
            </table>

            <p style="margin:0 0 6px;font-size:12px;color:#6b7280;text-transform:uppercase;letter-spacing:0.4px;">Access key</p>
            <p style="margin:0 0 16px;padding:10px 12px;background:#f3f4f6;border-radius:8px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:14px;color:#111827;">
              ${data.accessKey}
            </p>

            <p style="margin:0 0 16px;font-size:13px;color:#6b7280;">
              Link expires at <strong style="color:#111827;">${new Date(data.expiresAt).toLocaleString()}</strong>.
            </p>

            <table width="100%" cellpadding="0" cellspacing="0">
              <tr><td align="center" style="padding:4px 0 16px;">
                <a href="${data.accessLink}" 
                   style="display:inline-block;padding:12px 28px;background:linear-gradient(135deg,#2563eb,#0ea5e9);color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;border-radius:8px;box-shadow:0 2px 8px rgba(37,99,235,0.35);">
                  Open Shared Documents
                </a>
              </td></tr>
            </table>

            <p style="margin:12px 0 0;font-size:12px;color:#9ca3af;line-height:1.5;">
              If the button doesn't work, copy and paste this link:<br>
              <a href="${data.accessLink}" style="color:#2563eb;word-break:break-all;">${data.accessLink}</a>
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  }
}

function normalizeEnvBoolean(value?: string): boolean {
  if (!value) return false;
  const cleaned = value.split('#')[0]?.trim().toLowerCase();
  return cleaned === 'true' || cleaned === '1' || cleaned === 'yes';
}