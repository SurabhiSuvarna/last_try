import { DocumentRequestTemplate } from './document-request-template.entity';
import { DocumentRequestSubmission } from './document-request-submission.entity';
export declare class DocumentRequestItem {
    item_id: string;
    template_id: string;
    doc_type: string;
    template: DocumentRequestTemplate;
    submissions: DocumentRequestSubmission[];
}
