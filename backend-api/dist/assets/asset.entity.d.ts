export declare class Asset {
    asset_id: string;
    owner_id: string;
    title: string;
    type: string | null;
    encrypted_cid: string;
    content_hash: string | null;
    certificate_id: string | null;
    assigned_nominee_id: string | null;
    recipient_email: string | null;
    share_token: string | null;
    created_at: Date;
    wrapped_key: string | null;
    request_id: string | null;
}
