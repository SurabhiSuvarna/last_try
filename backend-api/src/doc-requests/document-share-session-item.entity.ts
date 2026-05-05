import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
} from 'typeorm';
import { Asset } from '../assets/asset.entity';
import { DocumentRequestItem } from './document-request-item.entity';
import { DocumentShareSession } from './document-share-session.entity';

@Entity({ name: 'document_share_session_items' })
@Index(['session_id', 'item_id'], { unique: true })
export class DocumentShareSessionItem {
    @PrimaryGeneratedColumn('uuid', { name: 'session_item_id' })
    session_item_id: string;

    @Index()
    @Column({ type: 'uuid', name: 'session_id' })
    session_id: string;

    @Index()
    @Column({ type: 'uuid', name: 'item_id' })
    item_id: string;

    @Index()
    @Column({ type: 'uuid', name: 'asset_id' })
    asset_id: string;

    @Column({ type: 'varchar', length: 255, name: 'share_token' })
    share_token: string;

    @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
    created_at: Date;

    @ManyToOne(() => DocumentShareSession, (session) => session.items, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'session_id' })
    session: DocumentShareSession;

    @ManyToOne(() => DocumentRequestItem, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'item_id' })
    item: DocumentRequestItem;

    @ManyToOne(() => Asset, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'asset_id' })
    asset: Asset;
}
