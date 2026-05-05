export declare class WalletMigrationCompleteDto {
    legacy_wallet_address: string;
    primary_wallet_address: string;
    legacy_signature: string;
    primary_signature: string;
    legacy_challenge_id?: string;
    primary_challenge_id?: string;
    deprecate_legacy?: boolean;
}
