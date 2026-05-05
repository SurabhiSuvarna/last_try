import { DocumentRequestTemplate } from './document-request-template.entity';
import { DocumentRequestSubmission } from './document-request-submission.entity';
export type InviteStatus = 'PENDING' | 'PARTIALLY_FULFILLED' | 'FULFILLED';
export type InviteIntelligenceStatus = 'NOT_STARTED' | 'RUNNING' | 'READY' | 'FAILED';
export declare class DocumentRequestInvite {
    invite_id: string;
    invite_token: string;
    template_id: string;
    email: string;
    status: InviteStatus;
    created_at: Date;
    fulfilled_at: Date | null;
    intelligence_status: InviteIntelligenceStatus;
    intelligence_report: Record<string, unknown> | null;
    intelligence_error: string | null;
    intelligence_generated_at: Date | null;
    template: DocumentRequestTemplate;
    submissions: DocumentRequestSubmission[];
}
