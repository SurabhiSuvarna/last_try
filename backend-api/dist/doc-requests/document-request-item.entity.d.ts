import { DocumentRequestTemplate } from './document-request-template.entity';
import { DocumentRequestSubmission } from './document-request-submission.entity';
export declare class DocumentRequestItem {
    item_id: string;
    template_id: string;
    doc_type: string;
    requested_for_invite_id: string | null;
    source: 'TEMPLATE' | 'AI_FOLLOW_UP';
    requested_requirement: string | null;
    template: DocumentRequestTemplate;
    submissions: DocumentRequestSubmission[];
}
