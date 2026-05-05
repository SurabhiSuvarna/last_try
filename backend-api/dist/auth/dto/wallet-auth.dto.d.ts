import { UserRole } from '../../users/user.entity';
export declare class WalletAuthDto {
    wallet_address: string;
    signature?: string;
    challenge_id?: string;
    auth_method?: 'embedded' | 'external';
    consent_version?: string;
    consent_hash?: string;
    full_name?: string;
    email?: string;
    phone_number?: string;
    role?: UserRole;
}
