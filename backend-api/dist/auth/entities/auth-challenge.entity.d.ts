export type AuthChallengePurpose = 'login' | 'migration_legacy' | 'migration_primary';
export declare class AuthChallenge {
    challenge_id: string;
    wallet_address: string;
    purpose: AuthChallengePurpose;
    domain: string;
    message: string;
    nonce: string;
    expires_at: Date;
    used_at: Date | null;
    created_at: Date;
}
