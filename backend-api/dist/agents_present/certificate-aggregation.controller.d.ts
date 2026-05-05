import { CertificateAggregationService } from "./certificate-aggregation.service";
export declare class CertificateAggregationController {
    private readonly aggregationService;
    constructor(aggregationService: CertificateAggregationService);
    getCertificate(id: string): Promise<{
        asset_id: string;
        metadata: Record<string, unknown>;
    } | null>;
}
