import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    OneToMany,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { DocumentRequestInvite } from './document-request-invite.entity';
import { DocumentShareSessionItem } from './document-share-session-item.entity';

export type DocumentShareSessionStatus = 'ACTIVE' | 'EXPIRED' | 'COMPLETED' | 'REVOKED';

@Entity({ name: 'document_share_sessions' })
export class DocumentShareSession {
    @PrimaryGeneratedColumn('uuid', { name: 'session_id' })
    session_id: string;

    @Index({ unique: true })
    @Column({ type: 'varchar', length: 128, name: 'access_token' })
    access_token: string;

    @Column({ type: 'varchar', length: 255, name: 'access_key_hash' })
    access_key_hash: string;

    @Column({ type: 'uuid', name: 'invite_id' })
    invite_id: string;

    @Index()
    @Column({ type: 'uuid', name: 'template_id' })
    template_id: string;

    @Index()
    @Column({ type: 'uuid', name: 'org_user_id' })
    org_user_id: string;

    @Index()
    @Column({ type: 'uuid', name: 'shared_by_user_id' })
    shared_by_user_id: string;

    @Column({ type: 'varchar', length: 150, name: 'shared_by_email' })
    shared_by_email: string;

    @Index()
    @Column({ type: 'timestamptz', name: 'access_expires_at' })
    access_expires_at: Date;

    @Column({ type: 'varchar', length: 30, name: 'status', default: 'ACTIVE' })
    status: DocumentShareSessionStatus;

    @Column({ type: 'varchar', length: 66, name: 'proof_commitment_hash' })
    proof_commitment_hash: string;

    @Column({ type: 'varchar', length: 100, name: 'proof_certificate_id', nullable: true })
    proof_certificate_id: string | null;

    @Column({ type: 'varchar', length: 66, name: 'proof_tx_hash', nullable: true })
    proof_tx_hash: string | null;

    @Column({ type: 'integer', name: 'proof_chain_id', nullable: true })
    proof_chain_id: number | null;

    @Column({ type: 'timestamptz', name: 'proof_recorded_at', nullable: true })
    proof_recorded_at: Date | null;

    @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
    created_at: Date;

    @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
    updated_at: Date;

    @ManyToOne(() => DocumentRequestInvite, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'invite_id' })
    invite: DocumentRequestInvite;

    @OneToMany(() => DocumentShareSessionItem, (item) => item.session, { cascade: true })
    items: DocumentShareSessionItem[];
}
