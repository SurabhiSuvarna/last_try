import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
} from 'typeorm';
import { DocumentRequestInvite } from './document-request-invite.entity';
import { DocumentRequestItem } from './document-request-item.entity';

@Entity({ name: 'document_request_submissions' })
export class DocumentRequestSubmission {
    @PrimaryGeneratedColumn('uuid', { name: 'submission_id' })
    submission_id: string;

    @Index()
    @Column({ type: 'uuid', name: 'invite_id' })
    invite_id: string;

    @Index()
    @Column({ type: 'uuid', name: 'item_id' })
    item_id: string;

    /** Existing asset from vault (Case 1) */
    @Column({ type: 'uuid', name: 'asset_id', nullable: true })
    asset_id: string | null;

    /** Free-text note when no asset exists yet (Case 2) */
    @Column({ type: 'text', name: 'upload_note', nullable: true })
    upload_note: string | null;

    @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
    created_at: Date;

    @ManyToOne(() => DocumentRequestInvite, (inv) => inv.submissions, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'invite_id' })
    invite: DocumentRequestInvite;

    @ManyToOne(() => DocumentRequestItem, (item) => item.submissions, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'item_id' })
    item: DocumentRequestItem;
}
