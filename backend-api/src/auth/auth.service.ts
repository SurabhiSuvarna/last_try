import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { randomBytes } from 'crypto';
import { ethers } from 'ethers';

import { User, UserRole } from '../users/user.entity';
import { WalletAuthDto } from './dto/wallet-auth.dto';
import { CompleteProfileDto } from './dto/complete-profile.dto';
import { RequestEmailOtpDto } from './dto/request-email-otp.dto';
import { VerifyEmailOtpDto } from './dto/verify-email-otp.dto';
import { AuthChallenge, AuthChallengePurpose } from './entities/auth-challenge.entity';
import { WalletConsent } from './entities/wallet-consent.entity';
import { WalletLink } from './entities/wallet-link.entity';
import { WalletMigrationNonceDto } from './dto/wallet-migration-nonce.dto';
import { WalletMigrationCompleteDto } from './dto/wallet-migration-complete.dto';

type AuthMethod = 'embedded' | 'external';

interface AuthContext {
  domain: string;
  clientIp: string;
}

interface RateLimitRecord {
  count: number;
  resetAt: number;
}

type PublicUser = {
  user_id: string;
  full_name: string;
  email: string;
  role: UserRole;
  phone_number: string | null;
  wallet_address?: string;
  legacy_wallet_address?: string;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
};

const ONBOARDING_ROLES: UserRole[] = ['OWNER', 'ISSUER', 'VERIFIER', 'ORGANIZATION'];

@Injectable()
export class AuthService {
  private readonly challengeTtlMs = 5 * 60 * 1000;
  private readonly rateLimitStore = new Map<string, RateLimitRecord>();

  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(AuthChallenge)
    private readonly challengeRepo: Repository<AuthChallenge>,
    @InjectRepository(WalletConsent)
    private readonly consentRepo: Repository<WalletConsent>,
    @InjectRepository(WalletLink)
    private readonly walletLinkRepo: Repository<WalletLink>,
    private readonly jwtService: JwtService
  ) {}

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private normalizeWalletAddress(address: string): string {
    try {
      return ethers.getAddress(address).toLowerCase();
    } catch {
      throw new BadRequestException('Valid checksum wallet address is required');
    }
  }

  private toChecksumAddress(address: string | null | undefined): string | undefined {
    if (!address) {
      return undefined;
    }

    try {
      return ethers.getAddress(address);
    } catch {
      return address;
    }
  }

  private toPublicUser(user: User): PublicUser {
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

  private consumeRateLimit(key: string, limit: number, windowMs: number): void {
    const now = Date.now();
    const existing = this.rateLimitStore.get(key);

    if (!existing || existing.resetAt <= now) {
      this.rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
      return;
    }

    if (existing.count >= limit) {
      throw new UnauthorizedException('Too many attempts. Please try again later.');
    }

    existing.count += 1;
    this.rateLimitStore.set(key, existing);
  }

  private generateToken(user: User, authMethod: AuthMethod, consentVersion: string) {
    if (!user.wallet_address) {
      throw new UnauthorizedException('User does not have a primary wallet');
    }

    const wallet = ethers.getAddress(user.wallet_address);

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

  private buildAuthMessage(params: {
    domain: string;
    walletAddress: string;
    nonce: string;
    purpose: AuthChallengePurpose;
    issuedAt: Date;
    expiresAt: Date;
  }): string {
    const checksumWallet = ethers.getAddress(params.walletAddress);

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

  private async createChallenge(
    walletAddress: string,
    purpose: AuthChallengePurpose,
    domain: string
  ): Promise<AuthChallenge> {
    const issuedAt = new Date();
    const expiresAt = new Date(issuedAt.getTime() + this.challengeTtlMs);
    const nonce = randomBytes(16).toString('hex');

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

  private async resolveChallenge(params: {
    walletAddress: string;
    purpose: AuthChallengePurpose;
    domain: string;
    challengeId?: string;
  }): Promise<AuthChallenge> {
    let challenge: AuthChallenge | null;

    if (params.challengeId) {
      challenge = await this.challengeRepo.findOne({ where: { challenge_id: params.challengeId } });
    } else {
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
      throw new UnauthorizedException('No active challenge found. Request a nonce first.');
    }

    if (challenge.wallet_address !== params.walletAddress) {
      throw new UnauthorizedException('Challenge wallet mismatch');
    }

    if (challenge.purpose !== params.purpose) {
      throw new UnauthorizedException('Challenge purpose mismatch');
    }

    if (challenge.domain !== params.domain) {
      throw new UnauthorizedException('Challenge domain mismatch');
    }

    if (challenge.used_at) {
      throw new UnauthorizedException('Challenge already used');
    }

    if (challenge.expires_at.getTime() <= Date.now()) {
      throw new UnauthorizedException('Challenge expired. Request a new nonce.');
    }

    return challenge;
  }

  private async verifyChallengeSignature(
    challenge: AuthChallenge,
    walletAddress: string,
    signature: string
  ): Promise<void> {
    let recoveredAddress: string;

    try {
      recoveredAddress = ethers.verifyMessage(challenge.message, signature);
    } catch {
      throw new UnauthorizedException('Invalid signature or malformed message');
    }

    if (recoveredAddress.toLowerCase() !== walletAddress) {
      throw new UnauthorizedException('Signature does not match wallet address');
    }

    challenge.used_at = new Date();
    await this.challengeRepo.save(challenge);
  }

  private async findUserByWalletAddress(walletAddress: string): Promise<User | null> {
    return this.userRepo
      .createQueryBuilder('user')
      .where('user.wallet_address = :walletAddress', { walletAddress })
      .orWhere('(user.legacy_wallet_address = :walletAddress AND user.legacy_wallet_deprecated_at IS NULL)', {
        walletAddress,
      })
      .getOne();
  }

 private async resolveUniqueEmailCandidate(
  walletAddress: string,
  requestedEmail?: string
): Promise<string> {

  // ✅ 1. Check if user already exists by wallet
  const existingUser = await this.findUserByWalletAddress(walletAddress);
  if (existingUser) {
    return existingUser.email; // ✅ ALWAYS use existing email
  }

  // ✅ 2. For new user → email is REQUIRED
  if (!requestedEmail) {
    throw new BadRequestException('Email is required for signup');
  }

  const normalizedEmail = this.normalizeEmail(requestedEmail);

  const existing = await this.userRepo.findOne({
    where: { email: normalizedEmail },
  });

  // 🔥 IMPORTANT CHANGE
  if (existing) {
    // ✅ Instead of throwing error → LINK wallet to existing user
    existing.wallet_address = walletAddress;
    return existing.email;
  }

  return normalizedEmail;
}

  private async createWalletUser(walletAddress: string, dto: WalletAuthDto): Promise<User> {
    if (!dto.role) {
      throw new BadRequestException('Role is required for first-time onboarding. Please sign up and choose a role.');
    }

    if (!ONBOARDING_ROLES.includes(dto.role)) {
      throw new BadRequestException('Selected role is not available for self-onboarding.');
    }

    const email = await this.resolveUniqueEmailCandidate(walletAddress, dto.email);

    const existingUser = await this.userRepo.findOne({
  where: { email },
});

if (existingUser) {
  existingUser.wallet_address = walletAddress;
  return this.userRepo.save(existingUser); // ✅ LINK user instead of creating new
}

const user = this.userRepo.create({
  full_name: dto.full_name?.trim() || 'Wallet User',
  email,
  role: dto.role,
  wallet_address: walletAddress,
  phone_number: dto.phone_number?.trim() || null,
  is_active: true,
  session_version: 1,
});

return this.userRepo.save(user);
  }

  private async updateWalletUserMetadata(user: User, dto: WalletAuthDto): Promise<User> {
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
  // ✅ Just ignore OR keep old email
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
          throw new ConflictException('Phone number already in use');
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

  private async recordConsent(walletAddress: string, consentVersion: string, consentHash: string): Promise<void> {
    const consent = this.consentRepo.create({
      wallet_address: walletAddress,
      consent_version: consentVersion,
      consent_hash: consentHash,
      withdrawn_at: null,
    });

    await this.consentRepo.save(consent);
  }

  private async getLatestConsentVersion(walletAddress: string): Promise<string | null> {
    const consent = await this.consentRepo
      .createQueryBuilder('consent')
      .where('consent.wallet_address = :walletAddress', { walletAddress })
      .andWhere('consent.withdrawn_at IS NULL')
      .orderBy('consent.accepted_at', 'DESC')
      .getOne();

    return consent?.consent_version ?? null;
  }

  async requestWalletNonce(dto: WalletAuthDto, context: AuthContext) {
    if (!dto.wallet_address) {
      throw new BadRequestException('wallet_address is required');
    }

    const walletAddress = this.normalizeWalletAddress(dto.wallet_address);

    this.consumeRateLimit(`nonce:${context.clientIp}`, 20, 60_000);

    const challenge = await this.createChallenge(walletAddress, 'login', context.domain);

    return {
      challenge_id: challenge.challenge_id,
      nonce: challenge.message,
      message: challenge.message,
      expires_at: challenge.expires_at.toISOString(),
    };
  }

  async walletAuth(dto: WalletAuthDto, context: AuthContext) {
    if (!dto.signature) {
      return this.requestWalletNonce(dto, context);
    }

    if (!dto.wallet_address) {
      throw new BadRequestException('wallet_address is required');
    }

    if (!dto.consent_version || !dto.consent_hash) {
      throw new BadRequestException('consent_version and consent_hash are required for login');
    }

    const walletAddress = this.normalizeWalletAddress(dto.wallet_address);
    const authMethod: AuthMethod = dto.auth_method || 'external';

    this.consumeRateLimit(`wallet-auth:${context.clientIp}`, 10, 60_000);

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
    } else {
      user = await this.updateWalletUserMetadata(user, dto);
    }

    if (!user.wallet_address) {
      user.wallet_address = walletAddress;
      user = await this.userRepo.save(user);
    }

    if (!user.is_active) {
      throw new UnauthorizedException('Account is inactive');
    }

    await this.recordConsent(walletAddress, dto.consent_version, dto.consent_hash);

    const token = this.generateToken(user, authMethod, dto.consent_version);

    return {
      token,
      user: this.toPublicUser(user),
    };
  }

  async requestMigrationNonce(userId: string, dto: WalletMigrationNonceDto, context: AuthContext) {
    const user = await this.userRepo.findOne({ where: { user_id: userId } });
    if (!user || !user.wallet_address) {
      throw new UnauthorizedException('User wallet context not found');
    }

    if (!user.is_active) {
      throw new UnauthorizedException('Account is inactive');
    }

    const requestedWallet = this.normalizeWalletAddress(dto.wallet_address);
    const currentPrimaryWallet = user.wallet_address;

    let purpose: AuthChallengePurpose;

    if (dto.stage === 'legacy') {
      if (requestedWallet !== currentPrimaryWallet) {
        throw new UnauthorizedException('Legacy nonce must be requested for current primary wallet');
      }
      purpose = 'migration_legacy';
    } else {
      if (requestedWallet === currentPrimaryWallet) {
        throw new BadRequestException('Primary wallet must be different from current wallet');
      }

      const walletInUse = await this.userRepo
        .createQueryBuilder('candidate')
        .where('candidate.wallet_address = :requestedWallet', { requestedWallet })
        .orWhere('candidate.legacy_wallet_address = :requestedWallet', { requestedWallet })
        .getOne();

      if (walletInUse && walletInUse.user_id !== user.user_id) {
        throw new ConflictException('Wallet already linked to another account');
      }

      purpose = 'migration_primary';
    }

    this.consumeRateLimit(`wallet-migration-nonce:${context.clientIp}`, 20, 60_000);

    const challenge = await this.createChallenge(requestedWallet, purpose, context.domain);

    return {
      challenge_id: challenge.challenge_id,
      nonce: challenge.message,
      message: challenge.message,
      expires_at: challenge.expires_at.toISOString(),
    };
  }

  async completeWalletMigration(userId: string, dto: WalletMigrationCompleteDto, context: AuthContext) {
    const user = await this.userRepo.findOne({ where: { user_id: userId } });
    if (!user || !user.wallet_address) {
      throw new UnauthorizedException('User wallet context not found');
    }

    if (!user.is_active) {
      throw new UnauthorizedException('Account is inactive');
    }

    const legacyWallet = this.normalizeWalletAddress(dto.legacy_wallet_address);
    const primaryWallet = this.normalizeWalletAddress(dto.primary_wallet_address);

    if (legacyWallet !== user.wallet_address) {
      throw new UnauthorizedException('Legacy wallet must match currently authenticated primary wallet');
    }

    if (primaryWallet === legacyWallet) {
      throw new BadRequestException('Primary wallet must be different from legacy wallet');
    }

    const walletInUse = await this.userRepo
      .createQueryBuilder('candidate')
      .where('candidate.wallet_address = :primaryWallet', { primaryWallet })
      .orWhere('candidate.legacy_wallet_address = :primaryWallet', { primaryWallet })
      .getOne();

    if (walletInUse && walletInUse.user_id !== user.user_id) {
      throw new ConflictException('Wallet already linked to another account');
    }

    this.consumeRateLimit(`wallet-migration-complete:${context.clientIp}`, 10, 60_000);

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

    const deprecateLegacy = dto.deprecate_legacy ?? true;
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

    const consentVersion =
      (await this.getLatestConsentVersion(primaryWallet)) ||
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

  async logout(userId: string) {
    const user = await this.userRepo.findOne({ where: { user_id: userId } });
    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    user.session_version += 1;
    await this.userRepo.save(user);

    return { success: true };
  }

  async getSession(userId: string) {
    const user = await this.userRepo.findOne({ where: { user_id: userId } });
    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    if (!user.is_active) {
      throw new UnauthorizedException('Account is inactive');
    }

    return {
      authenticated: true,
      session_version: user.session_version,
      user: this.toPublicUser(user),
    };
  }

  async withdrawConsent(userId: string, _reason?: string) {
    const user = await this.userRepo.findOne({ where: { user_id: userId } });
    if (!user || !user.wallet_address) {
      throw new UnauthorizedException('User wallet not found');
    }

    const now = new Date();

    await this.consentRepo
      .createQueryBuilder()
      .update(WalletConsent)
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

  async requestNonceByEmail(_email: string) {
    throw new BadRequestException('Email-based wallet nonce is disabled. Use wallet signature flow.');
  }

  async requestEmailOtp(_dto: RequestEmailOtpDto) {
    throw new BadRequestException('Email OTP auth is disabled. Use wallet-based authentication.');
  }

  async verifyEmailOtp(_dto: VerifyEmailOtpDto) {
    throw new BadRequestException('Email OTP auth is disabled. Use wallet-based authentication.');
  }

  async updateProfile(userId: string, dto: CompleteProfileDto) {
    if (!dto.full_name && !dto.email && !dto.phone_number) {
      throw new BadRequestException('At least one profile field must be provided');
    }

    const user = await this.userRepo.findOne({ where: { user_id: userId } });
    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    if (dto.full_name) {
      user.full_name = dto.full_name;
    }

    if (dto.email) {
      const normalizedEmail = this.normalizeEmail(dto.email);
      const existing = await this.userRepo.findOne({ where: { email: normalizedEmail } });
      if (existing && existing.user_id !== userId) {
        throw new ConflictException('Email already in use');
      }
      user.email = normalizedEmail;
    }

    if (dto.phone_number) {
      const existing = await this.userRepo.findOne({ where: { phone_number: dto.phone_number } });
      if (existing && existing.user_id !== userId) {
        throw new ConflictException('Phone number already in use');
      }
      user.phone_number = dto.phone_number;
    }

    const updatedUser = await this.userRepo.save(user);
    return { user: this.toPublicUser(updatedUser) };
  }

  async deleteAccount(userId: string) {
    const user = await this.userRepo.findOne({ where: { user_id: userId } });
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    await this.userRepo.remove(user);
    return { success: true };
  }
}
