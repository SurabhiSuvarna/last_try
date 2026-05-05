import { Repository } from 'typeorm';
import { Asset } from './asset.entity';
export declare class AssetService {
    private readonly assetRepo;
    constructor(assetRepo: Repository<Asset>);
    getAssetsByOwner(owner_id: string): Promise<Asset[]>;
    getAssetsByRecipientEmail(recipient_email: string): Promise<Asset[]>;
    getAssetById(asset_id: string): Promise<Asset | null>;
    getAssetByShareToken(share_token: string): Promise<Asset | null>;
    bindCertificateId(asset_id: string, certificate_id: string): Promise<Asset>;
    private generateShareToken;
    generateShareLink(asset_id: string): Promise<string>;
    getOrCreateShareLink(asset_id: string): Promise<string>;
}
