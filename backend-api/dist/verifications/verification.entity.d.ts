export declare class Verification {
    verification_id: string;
    request_id: string | null;
    asset_id: string | null;
    issuer_email: string;
    requester_email: string;
    status: 'SENT' | 'PENDING' | 'VERIFIED' | 'REJECTED';
    created_at: Date;
    updated_at: Date;
}
