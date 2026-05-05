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

    @ManyToOne(() => DocumentRequestTemplate, (t) => t.items, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'template_id' })
    template: DocumentRequestTemplate;

    @OneToMany(() => DocumentRequestSubmission, (s) => s.item)
    submissions: DocumentRequestSubmission[];
}
