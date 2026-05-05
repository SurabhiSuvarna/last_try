import { IpfsService } from './ipfs.service';
export declare class IpfsController {
    private readonly ipfsService;
    constructor(ipfsService: IpfsService);
    checkIpfsHealth(): Promise<{
        connected: boolean;
        message: any;
        error?: undefined;
    } | {
        connected: boolean;
        error: any;
        message?: undefined;
    }>;
    uploadEncryptedAsset(file: Express.Multer.File, title: string, type: string, content_hash: string, wallet_address: string, assigned_nominee_id: string, asset_id?: string, wrapped_key?: string, recipient_email?: string, request_id?: string, skip_ready_email?: string): Promise<{
        asset: import("../assets/asset.entity").Asset;
    }>;
}
