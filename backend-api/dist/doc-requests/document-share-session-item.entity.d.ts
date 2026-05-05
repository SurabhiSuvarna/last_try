import { Asset } from '../assets/asset.entity';
import { DocumentRequestItem } from './document-request-item.entity';
import { DocumentShareSession } from './document-share-session.entity';
export declare class DocumentShareSessionItem {
    session_item_id: string;
    session_id: string;
    item_id: string;
    asset_id: string;
    share_token: string;
    created_at: Date;
    session: DocumentShareSession;
    item: DocumentRequestItem;
    asset: Asset;
}
