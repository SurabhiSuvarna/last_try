import { Repository } from 'typeorm';
import { DocumentRequestTemplate } from './document-request-template.entity';
import { DocumentRequestItem } from './document-request-item.entity';
import { DocumentRequestInvite, InviteIntelligenceStatus } from './document-request-invite.entity';
import { DocumentRequestSubmission } from './document-request-submission.entity';
import { CreateTemplateDto, AddItemsDto, CreateInvitesDto, SubmitDocumentDto, CreateShareSessionDto, RecordShareProofDto, CreateDirectShareSessionDto } from './dto/doc-request.dto';
import { EmailService } from './email.service';
import { Asset } from '../assets/asset.entity';
import { User } from '../users/user.entity';
import { DocumentShareSession } from './document-share-session.entity';
import { DocumentShareSessionItem } from './document-share-session-item.entity';
import { VerificationAgentService } from '../verification-agent/verification-agent.service';
import type { VerificationAgentReport } from '../verification-agent/verification-agent.service';
import { OsintIntakeService, OsintIntakeResult } from './osint-intake.service';
export interface ListingCandidateIntelligence {
    template_id: string;
    invite_id: string;
    candidate_email: string;
    invite_status: DocumentRequestInvite['status'];
    verification_report: VerificationAgentReport;
    osint: OsintIntakeResult;
    ai_document_request: AiDocumentRequestResult;
}
export interface AiDocumentRequestResult {
    status: 'NONE' | 'REQUESTED' | 'ALREADY_REQUESTED' | 'EMAIL_FAILED';
    requested_docs: Array<{
        item_id: string;
        doc_type: string;
        requirement: string;
    }>;
    emails_sent: number;
    reason?: string;
}
export declare class DocumentRequestService {
    private readonly templateRepo;
    private readonly itemRepo;
    private readonly inviteRepo;
    private readonly submissionRepo;
    private readonly shareSessionRepo;
    private readonly shareSessionItemRepo;
    private readonly assetRepo;
    private readonly userRepo;
    private readonly emailService;
    private readonly verificationAgentService;
    private readonly osintIntakeService;
    private readonly defaultShareSessionMinutes;
    private readonly maxShareSessionMinutes;
    private readonly maxDirectShareAssets;
    private readonly directShareSecret;
    constructor(templateRepo: Repository<DocumentRequestTemplate>, itemRepo: Repository<DocumentRequestItem>, inviteRepo: Repository<DocumentRequestInvite>, submissionRepo: Repository<DocumentRequestSubmission>, shareSessionRepo: Repository<DocumentShareSession>, shareSessionItemRepo: Repository<DocumentShareSessionItem>, assetRepo: Repository<Asset>, userRepo: Repository<User>, emailService: EmailService, verificationAgentService: VerificationAgentService, osintIntakeService: OsintIntakeService);
    createTemplate(orgUserId: string, dto: CreateTemplateDto): Promise<{
        template_id: string;
        template_name: string;
        job_requirement_text: string | null;
    }>;
    addItems(templateId: string, orgUserId: string, dto: AddItemsDto): Promise<{
        items_added: number;
    }>;
    createInvites(templateId: string, orgUserId: string, dto: CreateInvitesDto): Promise<{
        invites_sent: number;
        emails_sent: number;
    }>;
    listTemplates(orgUserId: string): Promise<{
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
    getTemplateDetail(templateId: string, orgUserId: string): Promise<{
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
            intelligence_status: InviteIntelligenceStatus;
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
    listMyInvites(email: string): Promise<{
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
    listVerifiedAssetsForUserShare(params: {
        userId: string;
        walletAddress?: string;
    }): Promise<{
        asset_id: string;
        title: string;
        type: string | null;
        content_hash: string | null;
        created_at: string;
        share_token: string | null;
    }[]>;
    createDirectShareSession(params: {
        userId: string;
        userEmail: string;
        walletAddress?: string;
        appUrl?: string;
        dto: CreateDirectShareSessionDto;
    }): Promise<{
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
    submitDocument(inviteId: string, userEmail: string, dto: SubmitDocumentDto): Promise<{
        invite_id: string;
        status: import("./document-request-invite.entity").InviteStatus;
        submitted_count: number;
        total_items: number;
        intelligence_status: string;
    }>;
    analyzeInviteIntelligence(templateId: string, inviteId: string, orgUserId: string): Promise<ListingCandidateIntelligence>;
    listVerifiedAssetsForInvite(params: {
        inviteId: string;
        userId: string;
        userEmail: string;
        walletAddress?: string;
    }): Promise<{
        asset_id: string;
        title: string;
        type: string | null;
        content_hash: string | null;
        created_at: string;
        share_token: string | null;
        suggested: boolean;
    }[]>;
    private bindSubmittedAssetToInvite;
    private resolveInviteOsint;
    private queueInviteIntelligence;
    private markInviteIntelligence;
    private generateAndStoreInviteIntelligence;
    createShareSession(params: {
        inviteId: string;
        userId: string;
        userEmail: string;
        walletAddress?: string;
        appUrl?: string;
        dto: CreateShareSessionDto;
    }): Promise<{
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
    recordShareSessionProof(params: {
        sessionId: string;
        userId: string;
        userEmail: string;
        dto: RecordShareProofDto;
    }): Promise<{
        session_id: string;
        proof_commitment_hash: string;
        proof_tx_hash: string;
        proof_certificate_id: string | null;
        proof_chain_id: number | null;
        proof_recorded_at: Date;
        status: "COMPLETED";
    }>;
    accessShareSession(accessToken: string, accessKey: string, appUrl?: string): Promise<{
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
    getInviteByToken(token: string): Promise<DocumentRequestInvite>;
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
    selfApply(templateId: string, userId: string, userEmail: string, resume?: Express.Multer.File): Promise<{
        verification?: any;
        invite_id: string;
        invite_token: string;
        already_applied: boolean;
    }>;
    private getGlobalTemplateItems;
    private getItemsForInvite;
    private countItemsForInvite;
    private createAiFollowUpDocumentRequests;
    private buildFollowUpDocType;
    private _assertOrgOwns;
    private accessDirectShareSession;
    private createSignedDirectShareToken;
    private verifyDirectShareToken;
    private normalizeRecipientEmails;
    private isValidEmail;
    private resolveWalletAddress;
    private isVerifiedAsset;
    private normalizeShareSessionMinutes;
    private resolveAppBaseUrl;
    private generateAccessKey;
    private hashAccessKey;
    private compareAccessKey;
    private buildShareProofCommitmentHash;
    private ensureAssetShareToken;
    private updateInviteProgress;
}
