import { ConfigService } from "@nestjs/config";
import { BaseContractService } from "./base-contract.service";
interface CertificateMatch {
    certificateId: string;
    state: number;
    valid: boolean;
}
export interface CommitmentVerification {
    commitmentHash: string;
    matches: CertificateMatch[];
    valid: boolean;
    activeCertificateId: string | null;
}
export declare class CertificateRegistryService extends BaseContractService {
    private readonly address;
    private readonly verificationAddresses;
    private readonly deployBlock;
    private readonly maxBlockRange;
    private readonly minBlockRange;
    private readonly maxFetchRetries;
    private readonly retryBaseDelayMs;
    private readonly debugEnabled;
    private readonly verificationCache;
    private readonly verificationCacheTtlMs;
    constructor(base: BaseContractService, config: ConfigService);
    private contract;
    private getLogsChunked;
    private fetchLogsWithRetry;
    private isRetryableLogFetchError;
    private extractErrorMessage;
    private sleep;
    private normalizeCommitmentHash;
    private pruneVerificationCache;
    invalidateVerificationCache(commitmentHash: string): void;
    private getCommitmentHitsForRegistry;
    getCertificateState(certificateId: bigint): Promise<number>;
    isCertificateValid(certificateId: bigint): Promise<boolean>;
    getCertificateStateAtBlock(certificateId: bigint, blockNumber: number): Promise<number>;
    isCertificateValidAtBlock(certificateId: bigint, blockNumber: number): Promise<boolean>;
    getCommitmentHash(certificateId: bigint): Promise<string>;
    verifyCommitmentHash(commitmentHash: string): Promise<CommitmentVerification>;
    verifyCommitmentHashByCertificateId(commitmentHash: string, certificateId: string | bigint): Promise<CommitmentVerification>;
    private debug;
    private shortToken;
    getAllCertificateIds(): Promise<bigint[]>;
    getAllCertificates(): Promise<Array<{
        id: bigint;
        hash: string;
        state: number;
    }>>;
}
export {};
