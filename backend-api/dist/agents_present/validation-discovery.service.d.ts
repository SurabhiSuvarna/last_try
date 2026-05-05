export declare class ValidationDiscoveryService {
    private readonly logger;
    private readonly cache;
    private readonly cacheTtlMs;
    private readonly VALIDATION_RULES;
    private stableKey;
    private classifyCertificateType;
    private fallback;
    discoverValidations(metadata: any): Promise<any>;
}
