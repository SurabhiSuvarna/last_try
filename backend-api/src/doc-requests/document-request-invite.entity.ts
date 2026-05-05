import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    OneToMany,
    PrimaryGeneratedColumn,
} from 'typeorm';
import { DocumentRequestTemplate } from './document-request-template.entity';
import { DocumentRequestSubmission } from './document-request-submission.entity';

export type InviteStatus = 'PENDING' | 'PARTIALLY_FULFILLED' | 'FULFILLED';
export type InviteIntelligenceStatus = 'NOT_STARTED' | 'RUNNING' | 'READY' | 'FAILED';

@Entity({ name: 'document_request_invites' })
export class DocumentRequestInvite {
    @PrimaryGeneratedColumn('uuid', { name: 'invite_id' })
    invite_id: string;

    /** Secure token used in invite links (never expose invite_id directly) */
    @Index({ unique: true })
    @Column({ type: 'uuid', name: 'invite_token', generated: 'uuid' })
    invite_token: string;

    @Index()
    @Column({ type: 'uuid', name: 'template_id' })
    template_id: string;

    @Index()
    @Column({ length: 150, name: 'email' })
    email: string;

    @Column({ length: 30, name: 'status', default: 'PENDING' })
    status: InviteStatus;

    @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
    created_at: Date;

    @Column({ type: 'timestamptz', name: 'fulfilled_at', nullable: true })
    fulfilled_at: Date | null;

    @Column({ length: 30, name: 'intelligence_status', default: 'NOT_STARTED' })
    intelligence_status: InviteIntelligenceStatus;

    @Column({ type: 'jsonb', name: 'intelligence_report', nullable: true })
    intelligence_report: Record<string, unknown> | null;

    @Column({ type: 'text', name: 'intelligence_error', nullable: true })
    intelligence_error: string | null;

    @Column({ type: 'timestamptz', name: 'intelligence_generated_at', nullable: true })
    intelligence_generated_at: Date | null;

    @ManyToOne(() => DocumentRequestTemplate, (t) => t.invites, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'template_id' })
    template: DocumentRequestTemplate;

    @OneToMany(() => DocumentRequestSubmission, (s) => s.invite, { cascade: true })
    submissions: DocumentRequestSubmission[];
}
