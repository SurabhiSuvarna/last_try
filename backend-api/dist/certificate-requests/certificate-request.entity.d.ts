export declare class CertificateRequest {
    request_id: string;
    requester_id: string | null;
    issuer_id: string | null;
    requester_fullname: string;
    requester_email: string;
    issuer_email: string;
    description: string;
    asset_id: string | null;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    created_at: Date;
    updated_at: Date;
}
