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
exports.AuthController = void 0;
const common_1 = require("@nestjs/common");
const auth_service_1 = require("./auth.service");
const wallet_auth_dto_1 = require("./dto/wallet-auth.dto");
const complete_profile_dto_1 = require("./dto/complete-profile.dto");
const jwt_auth_guard_1 = require("./jwt-auth.guard");
const request_email_otp_dto_1 = require("./dto/request-email-otp.dto");
const verify_email_otp_dto_1 = require("./dto/verify-email-otp.dto");
const wallet_migration_nonce_dto_1 = require("./dto/wallet-migration-nonce.dto");
const wallet_migration_complete_dto_1 = require("./dto/wallet-migration-complete.dto");
const withdraw_consent_dto_1 = require("./dto/withdraw-consent.dto");
let AuthController = class AuthController {
    constructor(authService) {
        this.authService = authService;
    }
    extractDomain(req) {
        const origin = req.headers.origin;
        if (typeof origin === 'string' && origin.trim()) {
            try {
                return new URL(origin).host.toLowerCase();
            }
            catch {
            }
        }
        const host = req.headers.host;
        if (typeof host === 'string' && host.trim()) {
            return host.toLowerCase();
        }
        return 'unknown';
    }
    extractClientIp(req) {
        const forwarded = req.headers['x-forwarded-for'];
        if (typeof forwarded === 'string' && forwarded.trim()) {
            return forwarded.split(',')[0].trim();
        }
        if (Array.isArray(forwarded) && forwarded.length > 0) {
            return forwarded[0];
        }
        return req.ip || req.socket.remoteAddress || 'unknown';
    }
    requestContext(req) {
        return {
            domain: this.extractDomain(req),
            clientIp: this.extractClientIp(req),
        };
    }
    async register() {
        throw new common_1.NotImplementedException('Password-based registration disabled. Use wallet-based auth.');
    }
    async login() {
        throw new common_1.NotImplementedException('Password-based login disabled. Use wallet-based auth.');
    }
    async requestNonce(dto, req) {
        return this.authService.requestWalletNonce(dto, this.requestContext(req));
    }
    async walletLogin(dto, req) {
        return this.authService.walletAuth(dto, this.requestContext(req));
    }
    async walletAuth(dto, req) {
        return this.authService.walletAuth(dto, this.requestContext(req));
    }
    async requestNonceByEmail(email) {
        return this.authService.requestNonceByEmail(email);
    }
    async requestMigrationNonce(req, dto) {
        return this.authService.requestMigrationNonce(req.user.user_id, dto, this.requestContext(req));
    }
    async completeMigration(req, dto) {
        return this.authService.completeWalletMigration(req.user.user_id, dto, this.requestContext(req));
    }
    async requestEmailOtp(dto) {
        return this.authService.requestEmailOtp(dto);
    }
    async verifyEmailOtp(dto) {
        return this.authService.verifyEmailOtp(dto);
    }
    async logout(req) {
        return this.authService.logout(req.user.user_id);
    }
    async session(req) {
        return this.authService.getSession(req.user.user_id);
    }
    async me(req) {
        return this.authService.getSession(req.user.user_id);
    }
    async withdrawConsent(req, dto) {
        return this.authService.withdrawConsent(req.user.user_id, dto.reason);
    }
    async completeProfile(req, dto) {
        return this.authService.updateProfile(req.user.user_id, dto);
    }
    async deleteProfile(req) {
        return this.authService.deleteAccount(req.user.user_id);
    }
};
exports.AuthController = AuthController;
__decorate([
    (0, common_1.Post)('register'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "register", null);
__decorate([
    (0, common_1.Post)('login'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "login", null);
__decorate([
    (0, common_1.Post)('wallet/nonce'),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Request)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [wallet_auth_dto_1.WalletAuthDto, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "requestNonce", null);
__decorate([
    (0, common_1.Post)('wallet/login'),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Request)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [wallet_auth_dto_1.WalletAuthDto, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "walletLogin", null);
__decorate([
    (0, common_1.Post)('wallet'),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Request)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [wallet_auth_dto_1.WalletAuthDto, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "walletAuth", null);
__decorate([
    (0, common_1.Post)('wallet/by-email'),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })),
    __param(0, (0, common_1.Body)('email')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "requestNonceByEmail", null);
__decorate([
    (0, common_1.Post)('wallet/migration/nonce'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, wallet_migration_nonce_dto_1.WalletMigrationNonceDto]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "requestMigrationNonce", null);
__decorate([
    (0, common_1.Post)('wallet/migration/complete'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, wallet_migration_complete_dto_1.WalletMigrationCompleteDto]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "completeMigration", null);
__decorate([
    (0, common_1.Post)('email/request-otp'),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [request_email_otp_dto_1.RequestEmailOtpDto]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "requestEmailOtp", null);
__decorate([
    (0, common_1.Post)('email/verify-otp'),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [verify_email_otp_dto_1.VerifyEmailOtpDto]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "verifyEmailOtp", null);
__decorate([
    (0, common_1.Post)('logout'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __param(0, (0, common_1.Request)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "logout", null);
__decorate([
    (0, common_1.Get)('session'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __param(0, (0, common_1.Request)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "session", null);
__decorate([
    (0, common_1.Get)('me'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __param(0, (0, common_1.Request)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "me", null);
__decorate([
    (0, common_1.Post)('consent/withdraw'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, withdraw_consent_dto_1.WithdrawConsentDto]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "withdrawConsent", null);
__decorate([
    (0, common_1.Patch)('profile'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, complete_profile_dto_1.CompleteProfileDto]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "completeProfile", null);
__decorate([
    (0, common_1.Delete)('profile'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __param(0, (0, common_1.Request)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "deleteProfile", null);
exports.AuthController = AuthController = __decorate([
    (0, common_1.Controller)('auth'),
    __metadata("design:paramtypes", [auth_service_1.AuthService])
], AuthController);
