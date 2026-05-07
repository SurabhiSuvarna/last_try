// import {
//     Column,
//     CreateDateColumn,
//     Entity,
//     Index,
//     ManyToOne,
//     OneToMany,
//     PrimaryGeneratedColumn,
//     JoinColumn,
// } from 'typeorm';
// import { User } from '../users/user.entity';
// import { DocumentRequestItem } from './document-request-item.entity';
// import { DocumentRequestInvite } from './document-request-invite.entity';

// @Entity({ name: 'document_request_templates' })
// export class DocumentRequestTemplate {
//     @PrimaryGeneratedColumn('uuid', { name: 'template_id' })
//     template_id: string;

//     @Index()
//     @Column({ type: 'uuid', name: 'org_user_id' })
//     org_user_id: string;

//     @Column({ length: 255, name: 'template_name' })
//     template_name: string;

//     @Column({ type: 'text', name: 'job_description', nullable: true })
//     job_description: string | null;

//     @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
//     created_at: Date;

//     @ManyToOne(() => User, { onDelete: 'CASCADE' })
//     @JoinColumn({ name: 'org_user_id' })
//     org_user: User;

//     @OneToMany(() => DocumentRequestItem, (item) => item.template, { cascade: true })
//     items: DocumentRequestItem[];

//     @OneToMany(() => DocumentRequestInvite, (invite) => invite.template, { cascade: true })
//     invites: DocumentRequestInvite[];
// }

import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, ManyToOne, OneToMany, JoinColumn, Index } from 'typeorm';
import { User } from '../users/user.entity';
import { DocumentRequestItem } from './document-request-item.entity';
import { DocumentRequestInvite } from './document-request-invite.entity';


@Entity({ name: 'document_request_templates' })
export class DocumentRequestTemplate {
    @PrimaryGeneratedColumn('uuid', { name: 'template_id' })
    template_id: string;

    @Index()
    @Column({ type: 'uuid', name: 'org_user_id' })
    org_user_id: string;

    @Column({ length: 255, name: 'template_name' })
    template_name: string;

    @Column({ type: 'text', name: 'job_description', nullable: true })
    job_description: string | null;

    @Column({ type: 'text', nullable: true, default: null })
    job_requirement_text: string | null;

    @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
    created_at: Date;

    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'org_user_id' })
    org_user: User;

    @OneToMany(() => DocumentRequestItem, (item) => item.template, { cascade: true })
    items: DocumentRequestItem[];

    @OneToMany(() => DocumentRequestInvite, (invite) => invite.template, { cascade: true })
    invites: DocumentRequestInvite[];
}