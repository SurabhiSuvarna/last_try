import { Repository } from 'typeorm';
import { Asset } from '../assets/asset.entity';
import { MailerService } from '../certificate-requests/mailer.service';
export declare class IpfsService {
    private readonly assetRepo;
    private readonly mailer;
    private pinataJwt;
    private gateway;
    constructor(assetRepo: Repository<Asset>, mailer: MailerService);
    getFromIpfs(cid: string): Promise<Buffer>;
    private generateShareToken;
    private uploadToIpfs;
    storeEncryptedAsset(params: {
        owner_id: string;
        buffer: Buffer;
        title: string;
        type?: string;
        content_hash?: string;
        assigned_nominee_id?: string;
        asset_id?: string;
        wrapped_key?: string;
        recipient_email?: string;
        request_id?: string;
        skip_ready_email?: boolean;
    }): Promise<Asset>;
    checkConnection(): Promise<{
        connected: boolean;
        message: any;
        error?: undefined;
    } | {
        connected: boolean;
        error: any;
        message?: undefined;
    }>;
}
