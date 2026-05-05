import { ConfigService } from "@nestjs/config";
import { Request, Response } from "express";
import { AssetService } from "../assets/asset.service";
import { CertificateRegistryService } from "../ethereum/contracts/certificate-registry.service";
import { IpfsService } from "../ipfs/ipfs.service";
import { CertificateService } from "./certificate.service";
import { Certificate } from "./certificate.entity";
declare class CertificateStateDto {
    certificateId: string;
    state: number;
}
declare class CertificateDto {
    id: string;
    hash: string;
    state: number;
}
interface CertificateWithShareLink {
    asset_id: string;
    title: string;
    encrypted_cid: string | null;
    created_at: string;
    type: string | null;
    share_token: string | null;
    share_link: string | null;
}
interface PublicCertificateDto extends CertificateWithShareLink {
    chain_verification: {
        commitment_hash: string;
        valid: boolean;
        certificate_id: string | null;
        checked_at: string;
    };
    requires_wallet_unwrap: boolean;
}
declare class KeyAccessChallengeRequestDto {
    walletAddress: string;
}
declare class KeyAccessChallengeResponseDto {
    nonce: string;
    message: string;
    expiresAt: string;
}
declare class KeyUnwrapRequestDto {
    walletAddress: string;
    nonce: string;
    signature: string;
}
declare class KeyUnwrapResponseDto {
    wrapped_key: string;
}
declare class BindCertificateRequestDto {
    certificateId: string;
}
declare class CreateCertificateRecordDto {
    asset_id?: string | null;
    metadata: Record<string, unknown>;
}
export declare class CertificateController {
    private readonly certificates;
    private readonly assetService;
    private readonly ipfsService;
    private readonly certificateService;
    private readonly challengeTtlMs;
    private readonly challengeSecret;
    private readonly chainVerifyTimeoutMs;
    constructor(certificates: CertificateRegistryService, assetService: AssetService, ipfsService: IpfsService, certificateService: CertificateService, config: ConfigService);
    createCertificateRecord(body: CreateCertificateRecordDto): Promise<Certificate>;
    getAllCertificates(): Promise<CertificateDto[]>;
    getUserCertificates(req: Request, wallet: string, email?: string): Promise<CertificateWithShareLink[]>;
    getPublicCertificate(req: Request, shareToken: string): Promise<PublicCertificateDto>;
    viewCertificate(shareToken: string, res: Response): Promise<Response<any, Record<string, any>>>;
    issuePublicKeyAccessChallenge(shareToken: string, body: KeyAccessChallengeRequestDto): Promise<KeyAccessChallengeResponseDto>;
    unwrapPublicCertificateKey(shareToken: string, body: KeyUnwrapRequestDto): Promise<KeyUnwrapResponseDto>;
    generateShareLink(assetId: string): Promise<{
        share_link: string;
        share_token: string;
    }>;
    bindCertificateToAsset(assetId: string, body: BindCertificateRequestDto): Promise<{
        asset_id: string;
        certificate_id: string;
    }>;
    notifyRevoked(assetId: string): Promise<{
        ok: boolean;
    }>;
    getCertificateState(id: string, block?: string): Promise<CertificateStateDto>;
    isCertificateValid(id: string, block?: string): Promise<{
        certificateId: string;
        valid: boolean;
    }>;
    private getFrontendBaseUrl;
    private normalizeWalletAddress;
    private requireAssetByShareToken;
    private tryVerifyAssetOnChain;
    private assertWalletCanDecrypt;
    private buildShareAccessMessage;
    private createSignedChallenge;
    private verifySignedChallenge;
    private shortToken;
    private withTimeout;
}
export {};
