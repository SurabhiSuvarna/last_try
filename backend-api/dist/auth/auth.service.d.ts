import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { User, UserRole } from '../users/user.entity';
import { WalletAuthDto } from './dto/wallet-auth.dto';
import { CompleteProfileDto } from './dto/complete-profile.dto';
import { RequestEmailOtpDto } from './dto/request-email-otp.dto';
import { VerifyEmailOtpDto } from './dto/verify-email-otp.dto';
import { AuthChallenge } from './entities/auth-challenge.entity';
import { WalletConsent } from './entities/wallet-consent.entity';
import { WalletLink } from './entities/wallet-link.entity';
import { WalletMigrationNonceDto } from './dto/wallet-migration-nonce.dto';
import { WalletMigrationCompleteDto } from './dto/wallet-migration-complete.dto';
interface AuthContext {
    domain: string;
    clientIp: string;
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
export declare class AuthService {
    private readonly userRepo;
    private readonly challengeRepo;
    private readonly consentRepo;
    private readonly walletLinkRepo;
    private readonly jwtService;
    private readonly challengeTtlMs;
    private readonly rateLimitStore;
    constructor(userRepo: Repository<User>, challengeRepo: Repository<AuthChallenge>, consentRepo: Repository<WalletConsent>, walletLinkRepo: Repository<WalletLink>, jwtService: JwtService);
    private normalizeEmail;
    private normalizeWalletAddress;
    private toChecksumAddress;
    private toPublicUser;
    private consumeRateLimit;
    private generateToken;
    private buildAuthMessage;
    private createChallenge;
    private resolveChallenge;
    private verifyChallengeSignature;
    private findUserByWalletAddress;
    private resolveUniqueEmailCandidate;
    private createWalletUser;
    private updateWalletUserMetadata;
    private recordConsent;
    private getLatestConsentVersion;
    requestWalletNonce(dto: WalletAuthDto, context: AuthContext): Promise<{
        challenge_id: string;
        nonce: string;
        message: string;
        expires_at: string;
    }>;
    walletAuth(dto: WalletAuthDto, context: AuthContext): Promise<{
        challenge_id: string;
        nonce: string;
        message: string;
        expires_at: string;
    } | {
        token: string;
        user: PublicUser;
    }>;
    requestMigrationNonce(userId: string, dto: WalletMigrationNonceDto, context: AuthContext): Promise<{
        challenge_id: string;
        nonce: string;
        message: string;
        expires_at: string;
    }>;
    completeWalletMigration(userId: string, dto: WalletMigrationCompleteDto, context: AuthContext): Promise<{
        token: string;
        user: PublicUser;
        linkage: {
            primary_wallet: string | undefined;
            legacy_wallet: string | undefined;
            legacy_deprecated: boolean;
        };
    }>;
    logout(userId: string): Promise<{
        success: boolean;
    }>;
    getSession(userId: string): Promise<{
        authenticated: boolean;
        session_version: number;
        user: PublicUser;
    }>;
    withdrawConsent(userId: string, _reason?: string): Promise<{
        success: boolean;
        withdrawn_at: string;
    }>;
    requestNonceByEmail(_email: string): Promise<void>;
    requestEmailOtp(_dto: RequestEmailOtpDto): Promise<void>;
    verifyEmailOtp(_dto: VerifyEmailOtpDto): Promise<void>;
    updateProfile(userId: string, dto: CompleteProfileDto): Promise<{
        user: PublicUser;
    }>;
    deleteAccount(userId: string): Promise<{
        success: boolean;
    }>;
}
export {};
