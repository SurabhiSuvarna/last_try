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
var MailerService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.MailerService = void 0;
const common_1 = require("@nestjs/common");
const sgMail = require("@sendgrid/mail");
let MailerService = MailerService_1 = class MailerService {
    constructor() {
        this.logger = new common_1.Logger(MailerService_1.name);
        this.enabled = false;
        const apiKey = process.env.SENDGRID_API_KEY;
        if (!apiKey) {
            this.logger.warn('SENDGRID_API_KEY not set — Mailer Disabled');
            return;
        }
        sgMail.setApiKey(apiKey);
        this.enabled = true;
        this.logger.log('SendGrid mailer initialized');
    }
    async send(to, subject, html) {
        var _a;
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
        }
        catch (err) {
            this.logger.error(`❌ SendGrid error: ${err.message}`);
            if ((_a = err.response) === null || _a === void 0 ? void 0 : _a.body) {
                this.logger.error(`SendGrid response: ${JSON.stringify(err.response.body)}`);
            }
            return false;
        }
    }
};
exports.MailerService = MailerService;
exports.MailerService = MailerService = MailerService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [])
], MailerService);
