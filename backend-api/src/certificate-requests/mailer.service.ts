import { Injectable, Logger } from '@nestjs/common';
import * as sgMail from '@sendgrid/mail';

@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);
  private enabled = false;

  constructor() {
    const apiKey = process.env.SENDGRID_API_KEY;

    if (!apiKey) {
      this.logger.warn('SENDGRID_API_KEY not set — Mailer Disabled');
      return;
    }

    sgMail.setApiKey(apiKey);
    this.enabled = true;

    this.logger.log('SendGrid mailer initialized');
  }

  async send(to: string, subject: string, html: string): Promise<boolean> {
    if (!this.enabled) {
      this.logger.warn(`Mailer disabled — skipped sending to ${to}`);
      return false;
    }

    const fromEmail = process.env.EMAIL_FROM;

    if (!fromEmail) {
      this.logger.error('EMAIL_FROM not set');
      return false;
    }

    try {
      await sgMail.send({
        to,
        from: {
          email: fromEmail,
          name: 'Certisure',
        },
        subject,
        html,
      });

      this.logger.log(`✅ Mail sent to ${to}`);
      return true;
    } catch (err: any) {
      this.logger.error(`❌ SendGrid error: ${err.message}`);
      if (err.response?.body) {
        this.logger.error(`SendGrid response: ${JSON.stringify(err.response.body)}`);
      }
      return false;
    }
  }
}