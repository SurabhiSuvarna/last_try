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
exports.AuthService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const jwt_1 = require("@nestjs/jwt");
const crypto_1 = require("crypto");
const ethers_1 = require("ethers");
const user_entity_1 = require("../users/user.entity");
const auth_challenge_entity_1 = require("./entities/auth-challenge.entity");
const wallet_consent_entity_1 = require("./entities/wallet-consent.entity");
const wallet_link_entity_1 = require("./entities/wallet-link.entity");
const ONBOARDING_ROLES = ['OWNER', 'ISSUER', 'VERIFIER', 'ORGANIZATION'];
let AuthService = class AuthService {
    constructor(userRepo, challengeRepo, consentRepo, walletLinkRepo, jwtService) {
        this.userRepo = userRepo;
        this.challengeRepo = challengeRepo;
        this.consentRepo = consentRepo;
        this.walletLinkRepo = walletLinkRepo;
        this.jwtService = jwtService;
        this.challengeTtlMs = 5 * 60 * 1000;
        this.rateLimitStore = new Map();
    }
    normalizeEmail(email) {
        return email.trim().toLowerCase();
    }
    normalizeWalletAddress(address) {
        try {
            return ethers_1.ethers.getAddress(address).toLowerCase();
        }
        catch {
            throw new common_1.BadRequestException('Valid checksum wallet address is required');
        }
    }
    toChecksumAddress(address) {
        if (!address) {
            return undefined;
        }
        try {
            return ethers_1.ethers.getAddress(address);
        }
        catch {
            return address;
        }
    }
    toPublicUser(user) {
        return {
            user_id: user.user_id,
            full_name: user.full_name,
            email: user.email,
            role: user.role,
            phone_number: user.phone_number,
            wallet_address: this.toChecksumAddress(user.wallet_address),
            legacy_wallet_address: this.toChecksumAddress(user.legacy_wallet_address),
            is_active: user.is_active,
            created_at: user.created_at,
            updated_at: user.updated_at,
        };
    }
    consumeRateLimit(key, limit, windowMs) {
        const now = Date.now();
        const existing = this.rateLimitStore.get(key);
        if (!existing || existing.resetAt <= now) {
            this.rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
            return;
        }
        if (existing.count >= limit) {
            throw new common_1.UnauthorizedException('Too many attempts. Please try again later.');
        }
        existing.count += 1;
        this.rateLimitStore.set(key, existing);
    }
    generateToken(user, authMethod, consentVersion) {
        if (!user.wallet_address) {
            throw new common_1.UnauthorizedException('User does not have a primary wallet');
        }
        const wallet = ethers_1.ethers.getAddress(user.wallet_address);
        const payload = {
            sub: `wallet:${wallet}`,
            wallet,
            user_id: user.user_id,
            role: user.role,
            email: user.email,
            auth_method: authMethod,
            consent_version: consentVersion,
            session_version: user.session_version,
        };
        return this.jwtService.sign(payload);
    }
    buildAuthMessage(params) {
        const checksumWallet = ethers_1.ethers.getAddress(params.walletAddress);
        return [
            'Certisure Wallet Authentication',
            `Domain: ${params.domain}`,
            `Wallet: ${checksumWallet}`,
            `Nonce: ${params.nonce}`,
            `Purpose: ${params.purpose}`,
            `Issued At: ${params.issuedAt.toISOString()}`,
            `Expires At: ${params.expiresAt.toISOString()}`,
        ].join('\n');
    }
    async createChallenge(walletAddress, purpose, domain) {
        const issuedAt = new Date();
        const expiresAt = new Date(issuedAt.getTime() + this.challengeTtlMs);
        const nonce = (0, crypto_1.randomBytes)(16).toString('hex');
        const challenge = this.challengeRepo.create({
            wallet_address: walletAddress,
            purpose,
            domain,
            nonce,
            message: this.buildAuthMessage({
                domain,
                walletAddress,
                nonce,
                purpose,
                issuedAt,
                expiresAt,
            }),
            expires_at: expiresAt,
            used_at: null,
        });
        return this.challengeRepo.save(challenge);
    }
    async resolveChallenge(params) {
        let challenge;
        if (params.challengeId) {
            challenge = await this.challengeRepo.findOne({ where: { challenge_id: params.challengeId } });
        }
        else {
            challenge = await this.challengeRepo
                .createQueryBuilder('challenge')
                .where('challenge.wallet_address = :walletAddress', { walletAddress: params.walletAddress })
                .andWhere('challenge.purpose = :purpose', { purpose: params.purpose })
                .andWhere('challenge.domain = :domain', { domain: params.domain })
                .andWhere('challenge.used_at IS NULL')
                .orderBy('challenge.created_at', 'DESC')
                .getOne();
        }
        if (!challenge) {
            throw new common_1.UnauthorizedException('No active challenge found. Request a nonce first.');
        }
        if (challenge.wallet_address !== params.walletAddress) {
            throw new common_1.UnauthorizedException('Challenge wallet mismatch');
        }
        if (challenge.purpose !== params.purpose) {
            throw new common_1.UnauthorizedException('Challenge purpose mismatch');
        }
        if (challenge.domain !== params.domain) {
            throw new common_1.UnauthorizedException('Challenge domain mismatch');
        }
        if (challenge.used_at) {
            throw new common_1.UnauthorizedException('Challenge already used');
        }
        if (challenge.expires_at.getTime() <= Date.now()) {
            throw new common_1.UnauthorizedException('Challenge expired. Request a new nonce.');
        }
        return challenge;
    }
    async verifyChallengeSignature(challenge, walletAddress, signature) {
        let recoveredAddress;
        try {
            recoveredAddress = ethers_1.ethers.verifyMessage(challenge.message, signature);
        }
        catch {
            throw new common_1.UnauthorizedException('Invalid signature or malformed message');
        }
        if (recoveredAddress.toLowerCase() !== walletAddress) {
            throw new common_1.UnauthorizedException('Signature does not match wallet address');
        }
        challenge.used_at = new Date();
        await this.challengeRepo.save(challenge);
    }
    async findUserByWalletAddress(walletAddress) {
        return this.userRepo
            .createQueryBuilder('user')
            .where('user.wallet_address = :walletAddress', { walletAddress })
            .orWhere('(user.legacy_wallet_address = :walletAddress AND user.legacy_wallet_deprecated_at IS NULL)', {
            walletAddress,
        })
            .getOne();
    }
    async resolveUniqueEmailCandidate(walletAddress, requestedEmail) {
        const existingUser = await this.findUserByWalletAddress(walletAddress);
        if (existingUser) {
            return existingUser.email;
        }
        if (!requestedEmail) {
            throw new common_1.BadRequestException('Email is required for signup');
        }
        const normalizedEmail = this.normalizeEmail(requestedEmail);
        const existing = await this.userRepo.findOne({
            where: { email: normalizedEmail },
        });
        if (existing) {
            existing.wallet_address = walletAddress;
            return existing.email;
        }
        return normalizedEmail;
    }
    async createWalletUser(walletAddress, dto) {
        var _a, _b;
        if (!dto.role) {
            throw new common_1.BadRequestException('Role is required for first-time onboarding. Please sign up and choose a role.');
        }
        if (!ONBOARDING_ROLES.includes(dto.role)) {
            throw new common_1.BadRequestException('Selected role is not available for self-onboarding.');
        }
        const email = await this.resolveUniqueEmailCandidate(walletAddress, dto.email);
        const existingUser = await this.userRepo.findOne({
            where: { email },
        });
        if (existingUser) {
            existingUser.wallet_address = walletAddress;
            return this.userRepo.save(existingUser);
        }
        const user = this.userRepo.create({
            full_name: ((_a = dto.full_name) === null || _a === void 0 ? void 0 : _a.trim()) || 'Wallet User',
            email,
            role: dto.role,
            wallet_address: walletAddress,
            phone_number: ((_b = dto.phone_number) === null || _b === void 0 ? void 0 : _b.trim()) || null,
            is_active: true,
            session_version: 1,
        });
        return this.userRepo.save(user);
    }
    async updateWalletUserMetadata(user, dto) {
        let changed = false;
        if (dto.full_name) {
            const normalizedName = dto.full_name.trim();
            if (normalizedName && user.full_name !== normalizedName && user.full_name.startsWith('Wallet User')) {
                user.full_name = normalizedName;
                changed = true;
            }
        }
        if (dto.email) {
            const normalizedEmail = this.normalizeEmail(dto.email);
            if (user.email !== normalizedEmail && user.email.endsWith('@wallet.certisure')) {
                const existing = await this.userRepo.findOne({ where: { email: normalizedEmail } });
                if (existing && existing.user_id !== user.user_id) {
                    return user;
                }
                user.email = normalizedEmail;
                changed = true;
            }
        }
        if (dto.phone_number) {
            const normalizedPhone = dto.phone_number.trim();
            if (normalizedPhone && normalizedPhone !== user.phone_number) {
                const existing = await this.userRepo.findOne({ where: { phone_number: normalizedPhone } });
                if (existing && existing.user_id !== user.user_id) {
                    throw new common_1.ConflictException('Phone number already in use');
                }
                user.phone_number = normalizedPhone;
                changed = true;
            }
        }
        if (!changed) {
            return user;
        }
        return this.userRepo.save(user);
    }
    async recordConsent(walletAddress, consentVersion, consentHash) {
        const consent = this.consentRepo.create({
            wallet_address: walletAddress,
            consent_version: consentVersion,
            consent_hash: consentHash,
            withdrawn_at: null,
        });
        await this.consentRepo.save(consent);
    }
    async getLatestConsentVersion(walletAddress) {
        var _a;
        const consent = await this.consentRepo
            .createQueryBuilder('consent')
            .where('consent.wallet_address = :walletAddress', { walletAddress })
            .andWhere('consent.withdrawn_at IS NULL')
            .orderBy('consent.accepted_at', 'DESC')
            .getOne();
        return (_a = consent === null || consent === void 0 ? void 0 : consent.consent_version) !== null && _a !== void 0 ? _a : null;
    }
    async requestWalletNonce(dto, context) {
        if (!dto.wallet_address) {
            throw new common_1.BadRequestException('wallet_address is required');
        }
        const walletAddress = this.normalizeWalletAddress(dto.wallet_address);
        this.consumeRateLimit(`nonce:${context.clientIp}`, 20, 60000);
        const challenge = await this.createChallenge(walletAddress, 'login', context.domain);
        return {
            challenge_id: challenge.challenge_id,
            nonce: challenge.message,
            message: challenge.message,
            expires_at: challenge.expires_at.toISOString(),
        };
    }
    async walletAuth(dto, context) {
        if (!dto.signature) {
            return this.requestWalletNonce(dto, context);
        }
        if (!dto.wallet_address) {
            throw new common_1.BadRequestException('wallet_address is required');
        }
        if (!dto.consent_version || !dto.consent_hash) {
            throw new common_1.BadRequestException('consent_version and consent_hash are required for login');
        }
        const walletAddress = this.normalizeWalletAddress(dto.wallet_address);
        const authMethod = dto.auth_method || 'external';
        this.consumeRateLimit(`wallet-auth:${context.clientIp}`, 10, 60000);
        const challenge = await this.resolveChallenge({
            walletAddress,
            purpose: 'login',
            domain: context.domain,
            challengeId: dto.challenge_id,
        });
        await this.verifyChallengeSignature(challenge, walletAddress, dto.signature);
        let user = await this.findUserByWalletAddress(walletAddress);
        if (!user) {
            user = await this.createWalletUser(walletAddress, dto);
        }
        else {
            user = await this.updateWalletUserMetadata(user, dto);
        }
        if (!user.wallet_address) {
            user.wallet_address = walletAddress;
            user = await this.userRepo.save(user);
        }
        if (!user.is_active) {
            throw new common_1.UnauthorizedException('Account is inactive');
        }
        await this.recordConsent(walletAddress, dto.consent_version, dto.consent_hash);
        const token = this.generateToken(user, authMethod, dto.consent_version);
        return {
            token,
            user: this.toPublicUser(user),
        };
    }
    async requestMigrationNonce(userId, dto, context) {
        const user = await this.userRepo.findOne({ where: { user_id: userId } });
        if (!user || !user.wallet_address) {
            throw new common_1.UnauthorizedException('User wallet context not found');
        }
        if (!user.is_active) {
            throw new common_1.UnauthorizedException('Account is inactive');
        }
        const requestedWallet = this.normalizeWalletAddress(dto.wallet_address);
        const currentPrimaryWallet = user.wallet_address;
        let purpose;
        if (dto.stage === 'legacy') {
            if (requestedWallet !== currentPrimaryWallet) {
                throw new common_1.UnauthorizedException('Legacy nonce must be requested for current primary wallet');
            }
            purpose = 'migration_legacy';
        }
        else {
            if (requestedWallet === currentPrimaryWallet) {
                throw new common_1.BadRequestException('Primary wallet must be different from current wallet');
            }
            const walletInUse = await this.userRepo
                .createQueryBuilder('candidate')
                .where('candidate.wallet_address = :requestedWallet', { requestedWallet })
                .orWhere('candidate.legacy_wallet_address = :requestedWallet', { requestedWallet })
                .getOne();
            if (walletInUse && walletInUse.user_id !== user.user_id) {
                throw new common_1.ConflictException('Wallet already linked to another account');
            }
            purpose = 'migration_primary';
        }
        this.consumeRateLimit(`wallet-migration-nonce:${context.clientIp}`, 20, 60000);
        const challenge = await this.createChallenge(requestedWallet, purpose, context.domain);
        return {
            challenge_id: challenge.challenge_id,
            nonce: challenge.message,
            message: challenge.message,
            expires_at: challenge.expires_at.toISOString(),
        };
    }
    async completeWalletMigration(userId, dto, context) {
        var _a;
        const user = await this.userRepo.findOne({ where: { user_id: userId } });
        if (!user || !user.wallet_address) {
            throw new common_1.UnauthorizedException('User wallet context not found');
        }
        if (!user.is_active) {
            throw new common_1.UnauthorizedException('Account is inactive');
        }
        const legacyWallet = this.normalizeWalletAddress(dto.legacy_wallet_address);
        const primaryWallet = this.normalizeWalletAddress(dto.primary_wallet_address);
        if (legacyWallet !== user.wallet_address) {
            throw new common_1.UnauthorizedException('Legacy wallet must match currently authenticated primary wallet');
        }
        if (primaryWallet === legacyWallet) {
            throw new common_1.BadRequestException('Primary wallet must be different from legacy wallet');
        }
        const walletInUse = await this.userRepo
            .createQueryBuilder('candidate')
            .where('candidate.wallet_address = :primaryWallet', { primaryWallet })
            .orWhere('candidate.legacy_wallet_address = :primaryWallet', { primaryWallet })
            .getOne();
        if (walletInUse && walletInUse.user_id !== user.user_id) {
            throw new common_1.ConflictException('Wallet already linked to another account');
        }
        this.consumeRateLimit(`wallet-migration-complete:${context.clientIp}`, 10, 60000);
        const legacyChallenge = await this.resolveChallenge({
            walletAddress: legacyWallet,
            purpose: 'migration_legacy',
            domain: context.domain,
            challengeId: dto.legacy_challenge_id,
        });
        const primaryChallenge = await this.resolveChallenge({
            walletAddress: primaryWallet,
            purpose: 'migration_primary',
            domain: context.domain,
            challengeId: dto.primary_challenge_id,
        });
        await this.verifyChallengeSignature(legacyChallenge, legacyWallet, dto.legacy_signature);
        await this.verifyChallengeSignature(primaryChallenge, primaryWallet, dto.primary_signature);
        const deprecateLegacy = (_a = dto.deprecate_legacy) !== null && _a !== void 0 ? _a : true;
        const migrationTime = new Date();
        await this.walletLinkRepo.update({ user_id: user.user_id, is_active: true }, { is_active: false });
        const newLink = this.walletLinkRepo.create({
            user_id: user.user_id,
            legacy_wallet_address: legacyWallet,
            primary_wallet_address: primaryWallet,
            is_active: true,
            legacy_deprecated_at: deprecateLegacy ? migrationTime : null,
        });
        await this.walletLinkRepo.save(newLink);
        user.legacy_wallet_address = legacyWallet;
        user.wallet_address = primaryWallet;
        user.legacy_wallet_deprecated_at = deprecateLegacy ? migrationTime : null;
        user.session_version += 1;
        const updatedUser = await this.userRepo.save(user);
        const consentVersion = (await this.getLatestConsentVersion(primaryWallet)) ||
            (await this.getLatestConsentVersion(legacyWallet)) ||
            'v1.0';
        const token = this.generateToken(updatedUser, 'external', consentVersion);
        return {
            token,
            user: this.toPublicUser(updatedUser),
            linkage: {
                primary_wallet: this.toChecksumAddress(primaryWallet),
                legacy_wallet: this.toChecksumAddress(legacyWallet),
                legacy_deprecated: deprecateLegacy,
            },
        };
    }
    async logout(userId) {
        const user = await this.userRepo.findOne({ where: { user_id: userId } });
        if (!user) {
            throw new common_1.UnauthorizedException('User not found');
        }
        user.session_version += 1;
        await this.userRepo.save(user);
        return { success: true };
    }
    async getSession(userId) {
        const user = await this.userRepo.findOne({ where: { user_id: userId } });
        if (!user) {
            throw new common_1.UnauthorizedException('User not found');
        }
        if (!user.is_active) {
            throw new common_1.UnauthorizedException('Account is inactive');
        }
        return {
            authenticated: true,
            session_version: user.session_version,
            user: this.toPublicUser(user),
        };
    }
    async withdrawConsent(userId, _reason) {
        const user = await this.userRepo.findOne({ where: { user_id: userId } });
        if (!user || !user.wallet_address) {
            throw new common_1.UnauthorizedException('User wallet not found');
        }
        const now = new Date();
        await this.consentRepo
            .createQueryBuilder()
            .update(wallet_consent_entity_1.WalletConsent)
            .set({ withdrawn_at: now })
            .where('wallet_address = :walletAddress', { walletAddress: user.wallet_address })
            .andWhere('withdrawn_at IS NULL')
            .execute();
        user.is_active = false;
        user.session_version += 1;
        await this.userRepo.save(user);
        return {
            success: true,
            withdrawn_at: now.toISOString(),
        };
    }
    async requestNonceByEmail(_email) {
        throw new common_1.BadRequestException('Email-based wallet nonce is disabled. Use wallet signature flow.');
    }
    async requestEmailOtp(_dto) {
        throw new common_1.BadRequestException('Email OTP auth is disabled. Use wallet-based authentication.');
    }
    async verifyEmailOtp(_dto) {
        throw new common_1.BadRequestException('Email OTP auth is disabled. Use wallet-based authentication.');
    }
    async updateProfile(userId, dto) {
        if (!dto.full_name && !dto.email && !dto.phone_number) {
            throw new common_1.BadRequestException('At least one profile field must be provided');
        }
        const user = await this.userRepo.findOne({ where: { user_id: userId } });
        if (!user) {
            throw new common_1.UnauthorizedException('User not found');
        }
        if (dto.full_name) {
            user.full_name = dto.full_name;
        }
        if (dto.email) {
            const normalizedEmail = this.normalizeEmail(dto.email);
            const existing = await this.userRepo.findOne({ where: { email: normalizedEmail } });
            if (existing && existing.user_id !== userId) {
                throw new common_1.ConflictException('Email already in use');
            }
            user.email = normalizedEmail;
        }
        if (dto.phone_number) {
            const existing = await this.userRepo.findOne({ where: { phone_number: dto.phone_number } });
            if (existing && existing.user_id !== userId) {
                throw new common_1.ConflictException('Phone number already in use');
            }
            user.phone_number = dto.phone_number;
        }
        const updatedUser = await this.userRepo.save(user);
        return { user: this.toPublicUser(updatedUser) };
    }
    async deleteAccount(userId) {
        const user = await this.userRepo.findOne({ where: { user_id: userId } });
        if (!user) {
            throw new common_1.UnauthorizedException('User not found');
        }
        await this.userRepo.remove(user);
        return { success: true };
    }
};
exports.AuthService = AuthService;
exports.AuthService = AuthService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(user_entity_1.User)),
    __param(1, (0, typeorm_1.InjectRepository)(auth_challenge_entity_1.AuthChallenge)),
    __param(2, (0, typeorm_1.InjectRepository)(wallet_consent_entity_1.WalletConsent)),
    __param(3, (0, typeorm_1.InjectRepository)(wallet_link_entity_1.WalletLink)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        jwt_1.JwtService])
], AuthService);
