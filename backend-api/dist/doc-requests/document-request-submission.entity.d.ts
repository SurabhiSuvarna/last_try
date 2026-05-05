import { DocumentRequestInvite } from './document-request-invite.entity';
import { DocumentRequestItem } from './document-request-item.entity';
export declare class DocumentRequestSubmission {
    submission_id: string;
    invite_id: string;
    item_id: string;
    asset_id: string | null;
    upload_note: string | null;
    created_at: Date;
    invite: DocumentRequestInvite;
    item: DocumentRequestItem;
}
