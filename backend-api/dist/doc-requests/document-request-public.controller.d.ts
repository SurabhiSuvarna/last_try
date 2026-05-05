import type { Request } from 'express';
import { DocumentRequestService } from './document-request.service';
import { AccessShareSessionDto } from './dto/doc-request.dto';
export declare class DocumentRequestPublicController {
    private readonly docRequestService;
    constructor(docRequestService: DocumentRequestService);
    previewInvite(token: string): Promise<{
        invite_token: string;
        template_name: string;
        status: import("./document-request-invite.entity").InviteStatus;
        created_at: Date;
        fulfilled_at: Date | null;
        items: {
            item_id: string;
            doc_type: string;
            submitted: boolean;
        }[];
    }>;
    listPublicPostings(): Promise<{
        template_id: string;
        template_name: string;
        organization_name: string;
        created_at: Date;
        required_docs: {
            item_id: string;
            doc_type: string;
        }[];
    }[]>;
    getTemplatePosting(templateId: string): Promise<{
        template_id: string;
        template_name: string;
        organization_name: string;
        created_at: Date;
        required_docs: {
            item_id: string;
            doc_type: string;
        }[];
    }>;
    accessShareSession(req: Request, token: string, body: AccessShareSessionDto): Promise<{
        session_id: string;
        invite_id: string;
        template_name: string;
        shared_by_email: string;
        created_at: string;
        expires_at: string;
        proof: {
            commitment_hash: null;
            tx_hash: null;
            certificate_id: null;
            chain_id: null;
            recorded_at: null;
        };
        documents: {
            item_id: string;
            doc_type: string;
            asset_id: string;
            share_token: string;
            share_link: string;
        }[];
    } | {
        session_id: string;
        invite_id: string;
        template_name: string;
        shared_by_email: string;
        created_at: Date;
        expires_at: Date;
        proof: {
            commitment_hash: string;
            tx_hash: string | null;
            certificate_id: string | null;
            chain_id: number | null;
            recorded_at: Date | null;
        };
        documents: {
            item_id: string;
            doc_type: string;
            asset_id: string;
            share_token: string;
            share_link: string;
        }[];
    }>;
}
