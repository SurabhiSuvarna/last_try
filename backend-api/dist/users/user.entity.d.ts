export type UserRole = 'OWNER' | 'NOMINEE' | 'ACCESS_NOMINEE' | 'VERIFIER' | 'ISSUER' | 'REVIEWER' | 'ORGANIZATION';
export declare class User {
    user_id: string;
    full_name: string;
    email: string;
    wallet_address: string | null;
    legacy_wallet_address: string | null;
    legacy_wallet_deprecated_at: Date | null;
    wallet_nonce: string | null;
    phone_number: string | null;
    role: UserRole;
    is_active: boolean;
    session_version: number;
    created_at: Date;
    updated_at: Date;
}
