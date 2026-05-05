import type { Request as ExpressRequest } from 'express';
import { AuthService } from './auth.service';
import { WalletAuthDto } from './dto/wallet-auth.dto';
import { CompleteProfileDto } from './dto/complete-profile.dto';
import { RequestEmailOtpDto } from './dto/request-email-otp.dto';
import { VerifyEmailOtpDto } from './dto/verify-email-otp.dto';
import { WalletMigrationNonceDto } from './dto/wallet-migration-nonce.dto';
import { WalletMigrationCompleteDto } from './dto/wallet-migration-complete.dto';
import { WithdrawConsentDto } from './dto/withdraw-consent.dto';
interface JwtRequestUser {
    user_id: string;
    role?: string;
    email?: string;
    wallet?: string;
}
export declare class AuthController {
    private readonly authService;
    constructor(authService: AuthService);
    private extractDomain;
    private extractClientIp;
    private requestContext;
    register(): Promise<void>;
    login(): Promise<void>;
    requestNonce(dto: WalletAuthDto, req: ExpressRequest): Promise<{
        challenge_id: string;
        nonce: string;
        message: string;
        expires_at: string;
    }>;
    walletLogin(dto: WalletAuthDto, req: ExpressRequest): Promise<{
        challenge_id: string;
        nonce: string;
        message: string;
        expires_at: string;
    } | {
        token: string;
        user: {
            user_id: string;
            full_name: string;
            email: string;
            role: import("../users/user.entity").UserRole;
            phone_number: string | null;
            wallet_address?: string;
            legacy_wallet_address?: string;
            is_active: boolean;
            created_at: Date;
            updated_at: Date;
        };
    }>;
    walletAuth(dto: WalletAuthDto, req: ExpressRequest): Promise<{
        challenge_id: string;
        nonce: string;
        message: string;
        expires_at: string;
    } | {
        token: string;
        user: {
            user_id: string;
            full_name: string;
            email: string;
            role: import("../users/user.entity").UserRole;
            phone_number: string | null;
            wallet_address?: string;
            legacy_wallet_address?: string;
            is_active: boolean;
            created_at: Date;
            updated_at: Date;
        };
    }>;
    requestNonceByEmail(email: string): Promise<void>;
    requestMigrationNonce(req: ExpressRequest & {
        user: JwtRequestUser;
    }, dto: WalletMigrationNonceDto): Promise<{
        challenge_id: string;
        nonce: string;
        message: string;
        expires_at: string;
    }>;
    completeMigration(req: ExpressRequest & {
        user: JwtRequestUser;
    }, dto: WalletMigrationCompleteDto): Promise<{
        token: string;
        user: {
            user_id: string;
            full_name: string;
            email: string;
            role: import("../users/user.entity").UserRole;
            phone_number: string | null;
            wallet_address?: string;
            legacy_wallet_address?: string;
            is_active: boolean;
            created_at: Date;
            updated_at: Date;
        };
        linkage: {
            primary_wallet: string | undefined;
            legacy_wallet: string | undefined;
            legacy_deprecated: boolean;
        };
    }>;
    requestEmailOtp(dto: RequestEmailOtpDto): Promise<void>;
    verifyEmailOtp(dto: VerifyEmailOtpDto): Promise<void>;
    logout(req: ExpressRequest & {
        user: JwtRequestUser;
    }): Promise<{
        success: boolean;
    }>;
    session(req: ExpressRequest & {
        user: JwtRequestUser;
    }): Promise<{
        authenticated: boolean;
        session_version: number;
        user: {
            user_id: string;
            full_name: string;
            email: string;
            role: import("../users/user.entity").UserRole;
            phone_number: string | null;
            wallet_address?: string;
            legacy_wallet_address?: string;
            is_active: boolean;
            created_at: Date;
            updated_at: Date;
        };
    }>;
    me(req: ExpressRequest & {
        user: JwtRequestUser;
    }): Promise<{
        authenticated: boolean;
        session_version: number;
        user: {
            user_id: string;
            full_name: string;
            email: string;
            role: import("../users/user.entity").UserRole;
            phone_number: string | null;
            wallet_address?: string;
            legacy_wallet_address?: string;
            is_active: boolean;
            created_at: Date;
            updated_at: Date;
        };
    }>;
    withdrawConsent(req: ExpressRequest & {
        user: JwtRequestUser;
    }, dto: WithdrawConsentDto): Promise<{
        success: boolean;
        withdrawn_at: string;
    }>;
    completeProfile(req: ExpressRequest & {
        user: JwtRequestUser;
    }, dto: CompleteProfileDto): Promise<{
        user: {
            user_id: string;
            full_name: string;
            email: string;
            role: import("../users/user.entity").UserRole;
            phone_number: string | null;
            wallet_address?: string;
            legacy_wallet_address?: string;
            is_active: boolean;
            created_at: Date;
            updated_at: Date;
        };
    }>;
    deleteProfile(req: ExpressRequest & {
        user: JwtRequestUser;
    }): Promise<{
        success: boolean;
    }>;
}
export {};
