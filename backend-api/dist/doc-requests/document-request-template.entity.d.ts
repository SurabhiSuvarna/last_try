import { User } from '../users/user.entity';
import { DocumentRequestItem } from './document-request-item.entity';
import { DocumentRequestInvite } from './document-request-invite.entity';
export declare class DocumentRequestTemplate {
    template_id: string;
    org_user_id: string;
    template_name: string;
    job_description: string | null;
    job_requirement_text: string | null;
    created_at: Date;
    org_user: User;
    items: DocumentRequestItem[];
    invites: DocumentRequestInvite[];
}
