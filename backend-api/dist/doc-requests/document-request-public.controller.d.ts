import type { Request as ExpressRequest } from 'express';
import { DocumentRequestService } from './document-request.service';
import { CreateTemplateDto, AddItemsDto, CreateInvitesDto, SubmitDocumentDto, CreateShareSessionDto, RecordShareProofDto, CreateDirectShareSessionDto, AccessShareSessionDto } from './dto/doc-request.dto';
interface JwtUser {
    user_id: string;
    email: string;
    role: string;
    wallet?: string;
}
export declare class DocumentRequestController {
    private readonly docRequestService;
    constructor(docRequestService: DocumentRequestService);
    createTemplate(req: ExpressRequest & {
        user: JwtUser;
    }, body: CreateTemplateDto): Promise<{
        template_id: string;
        template_name: string;
        job_requirement_text: string | null;
    }>;
    listTemplates(req: ExpressRequest & {
        user: JwtUser;
    }): Promise<{
        template_id: string;
        template_name: string;
        job_requirement_text: string | null;
        created_at: Date;
        required_docs: string[];
        invites_total: number;
        invites_pending: number;
        invites_partial: number;
        invites_fulfilled: number;
    }[]>;
    getTemplateDetail(req: ExpressRequest & {
        user: JwtUser;
    }, templateId: string): Promise<{
        template_id: string;
        template_name: string;
        job_requirement_text: string | null;
        created_at: Date;
        required_docs: {
            item_id: string;
            doc_type: string;
        }[];
        invites: {
            invite_id: string;
            email: string;
            status: import("./document-request-invite.entity").InviteStatus;
            created_at: Date;
            fulfilled_at: Date | null;
            intelligence_status: import("./document-request-invite.entity").InviteIntelligenceStatus;
            intelligence_generated_at: Date | null;
            intelligence_error: string | null;
            intelligence_report: Record<string, unknown> | null;
            items: {
                item_id: string;
                doc_type: string;
                source: "TEMPLATE" | "AI_FOLLOW_UP";
                requested_requirement: string | null;
                submitted: boolean;
                asset_id: string | null;
                upload_note: string | null;
            }[];
        }[];
    }>;
    analyzeInviteIntelligence(req: ExpressRequest & {
        user: JwtUser;
    }, templateId: string, inviteId: string): Promise<import("./document-request.service").ListingCandidateIntelligence>;
    addItems(req: ExpressRequest & {
        user: JwtUser;
    }, templateId: string, body: AddItemsDto): Promise<{
        items_added: number;
    }>;
    createInvites(req: ExpressRequest & {
        user: JwtUser;
    }, templateId: string, body: CreateInvitesDto): Promise<{
        invites_sent: number;
        emails_sent: number;
    }>;
    selfApply(req: ExpressRequest & {
        user: JwtUser;
    }, templateId: string, resume?: Express.Multer.File): Promise<{
        verification?: any;
        invite_id: string;
        invite_token: string;
        already_applied: boolean;
    }>;
    listMyInvites(req: ExpressRequest & {
        user: JwtUser;
    }): Promise<{
        invite_id: string;
        invite_token: string;
        template_id: string;
        template_name: string;
        status: import("./document-request-invite.entity").InviteStatus;
        created_at: Date;
        fulfilled_at: Date | null;
        items: {
            item_id: string;
            doc_type: string;
            source: "TEMPLATE" | "AI_FOLLOW_UP";
            requested_requirement: string | null;
            submitted: boolean;
            submission_id: string | null;
            asset_id: string | null;
            upload_note: string | null;
        }[];
    }[]>;
    submitDocument(req: ExpressRequest & {
        user: JwtUser;
    }, inviteId: string, body: SubmitDocumentDto): Promise<{
        invite_id: string;
        status: import("./document-request-invite.entity").InviteStatus;
        submitted_count: number;
        total_items: number;
        intelligence_status: string;
    }>;
    listVerifiedAssetsForInvite(req: ExpressRequest & {
        user: JwtUser;
    }, inviteId: string): Promise<{
        asset_id: string;
        title: string;
        type: string | null;
        content_hash: string | null;
        created_at: string;
        share_token: string | null;
        suggested: boolean;
    }[]>;
    listVerifiedAssetsForUserShare(req: ExpressRequest & {
        user: JwtUser;
    }): Promise<{
        asset_id: string;
        title: string;
        type: string | null;
        content_hash: string | null;
        created_at: string;
        share_token: string | null;
    }[]>;
    createDirectShareSession(req: ExpressRequest & {
        user: JwtUser;
    }, body: CreateDirectShareSessionDto): Promise<{
        session_type: string;
        session_id: string;
        status: "ACTIVE";
        created_at: string;
        expires_at: string;
        access_link: string;
        access_key: string;
        recipients_total: number;
        emails_sent: number;
        shared_documents: {
            asset_id: string;
            title: string;
            type: string | null;
            share_token: string;
            share_link: string;
        }[];
    }>;
    createShareSession(req: ExpressRequest & {
        user: JwtUser;
    }, inviteId: string, body: CreateShareSessionDto): Promise<{
        session_id: string;
        invite_id: string;
        status: import("./document-share-session.entity").DocumentShareSessionStatus;
        created_at: Date;
        expires_at: Date;
        access_link: string;
        access_key: string;
        proof_commitment_hash: string;
        proof_recorded: boolean;
        invite_progress: {
            status: import("./document-request-invite.entity").InviteStatus;
            submitted_count: number;
            total_items: number;
        };
        shared_documents: {
            item_id: string;
            doc_type: string;
            asset_id: string;
            title: string;
            share_token: string;
            share_link: string;
        }[];
    }>;
    recordShareProof(req: ExpressRequest & {
        user: JwtUser;
    }, sessionId: string, body: RecordShareProofDto): Promise<{
        session_id: string;
        proof_commitment_hash: string;
        proof_tx_hash: string;
        proof_certificate_id: string | null;
        proof_chain_id: number | null;
        proof_recorded_at: Date;
        status: "COMPLETED";
    }>;
}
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
            source: "TEMPLATE" | "AI_FOLLOW_UP";
            requested_requirement: string | null;
            submitted: boolean;
        }[];
    }>;
    listPublicPostings(): Promise<{
        template_id: string;
        template_name: string;
        job_requirement_text: string | null;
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
        job_requirement_text: string | null;
        organization_name: string;
        created_at: Date;
        required_docs: {
            item_id: string;
            doc_type: string;
        }[];
    }>;
    accessShareSession(req: ExpressRequest, token: string, body: AccessShareSessionDto): Promise<{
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
export {};
