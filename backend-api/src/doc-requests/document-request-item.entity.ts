import {
    Column,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    OneToMany,
    PrimaryGeneratedColumn,
} from 'typeorm';
import { DocumentRequestTemplate } from './document-request-template.entity';
import { DocumentRequestSubmission } from './document-request-submission.entity';

@Entity({ name: 'document_request_items' })
export class DocumentRequestItem {
    @PrimaryGeneratedColumn('uuid', { name: 'item_id' })
    item_id: string;

    @Index()
    @Column({ type: 'uuid', name: 'template_id' })
    template_id: string;

    @Column({ length: 255, name: 'doc_type' })
    doc_type: string;

    /** Which invite this item was scoped to, if any. Null = applies to all invitees. */
    @Index()
    @Column({ type: 'uuid', name: 'requested_for_invite_id', nullable: true })
    requested_for_invite_id: string | null;

    /** TEMPLATE = seeded from the template; AI_FOLLOW_UP = dynamically added by the verifier. */
    @Column({ length: 40, name: 'source', default: 'TEMPLATE' })
    source: 'TEMPLATE' | 'AI_FOLLOW_UP';

    /** The specific policy or job requirement text this item is satisfying. */
    @Column({ type: 'text', name: 'requested_requirement', nullable: true })
    requested_requirement: string | null;

    @ManyToOne(() => DocumentRequestTemplate, (t) => t.items, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'template_id' })
    template: DocumentRequestTemplate;

    @OneToMany(() => DocumentRequestSubmission, (s) => s.item)
    submissions: DocumentRequestSubmission[];
}