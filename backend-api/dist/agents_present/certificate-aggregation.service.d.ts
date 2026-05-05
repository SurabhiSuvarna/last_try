import { Repository } from "typeorm";
import { Certificate } from "../certificates/certificate.entity";
import { Asset } from "../assets/asset.entity";
import { Verification } from "../verifications/verification.entity";
import { CertificateRequest } from "../certificate-requests/certificate-request.entity";
import { AssetService } from "../assets/asset.service";
import { ValidationDiscoveryService } from "./validation-discovery.service";
export interface UnifiedCredential {
    id: string;
    type: string;
    title: string;
    issuer: string;
    recipient: string;
    date: string;
    description: string;
    required_validations: string[];
    raw_metadata: any;
    created_at: Date;
    is_verified: boolean;
    share_link?: string | null;
    asset_owner_id?: string | null;
    asset_recipient_email?: string | null;
    asset_request_id?: string | null;
    metadata_source?: 'certificate' | 'asset';
    institution_verified?: boolean;
    company_verified?: boolean;
    employer_verified?: boolean;
    validation_results?: Record<string, boolean>;
}
export declare class CertificateAggregationService {
    private readonly certRepo;
    private readonly assetRepo;
    private readonly verificationRepo;
    private readonly requestRepo;
    private readonly assetService;
    private readonly validationDiscovery;
    private readonly logger;
    constructor(certRepo: Repository<Certificate>, assetRepo: Repository<Asset>, verificationRepo: Repository<Verification>, requestRepo: Repository<CertificateRequest>, assetService: AssetService, validationDiscovery: ValidationDiscoveryService);
    getCertificate(id: string): Promise<{
        asset_id: string;
        metadata: Record<string, unknown>;
    } | null>;
    private findIssuerInDetails;
    private normalizeTitleForKey;
    private titlesMatch;
    private deriveIssuer;
    private deriveDate;
    aggregateUserCertificates(userIdentifier?: string): Promise<UnifiedCredential[]>;
}
