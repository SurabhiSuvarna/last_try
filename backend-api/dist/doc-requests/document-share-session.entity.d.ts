import { DocumentRequestInvite } from './document-request-invite.entity';
import { DocumentShareSessionItem } from './document-share-session-item.entity';
export type DocumentShareSessionStatus = 'ACTIVE' | 'EXPIRED' | 'COMPLETED' | 'REVOKED';
export declare class DocumentShareSession {
    session_id: string;
    access_token: string;
    access_key_hash: string;
    invite_id: string;
    template_id: string;
    org_user_id: string;
    shared_by_user_id: string;
    shared_by_email: string;
    access_expires_at: Date;
    status: DocumentShareSessionStatus;
    proof_commitment_hash: string;
    proof_certificate_id: string | null;
    proof_tx_hash: string | null;
    proof_chain_id: number | null;
    proof_recorded_at: Date | null;
    created_at: Date;
    updated_at: Date;
    invite: DocumentRequestInvite;
    items: DocumentShareSessionItem[];
}
