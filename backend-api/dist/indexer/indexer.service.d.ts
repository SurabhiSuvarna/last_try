export declare class IndexerService {
    private readonly logger;
    private provider;
    private eventListeners;
    private readonly maxBlockRange;
    private readonly minBlockRange;
    private readonly maxFetchRetries;
    private readonly retryBaseDelayMs;
    constructor();
    private loadConfig;
    private initializeProvider;
    private getPositiveNumberFromEnv;
    private getNonNegativeIntegerFromEnv;
    private resolveToBlockNumber;
    private getLogsChunked;
    private fetchLogsWithRetry;
    private isRetryableLogFetchError;
    private extractErrorMessage;
    private sleep;
    indexContractEvents(contractAddress: string, abi: any, eventName: string, fromBlock?: number, toBlock?: number | string): Promise<any[]>;
    watchContractEvents(contractAddress: string, abi: any, eventName: string, callback: (event: any) => void): Promise<{
        stop: () => void;
    }>;
    getTransactionsByAddress(address: string, startBlock?: number, endBlock?: number | string): Promise<any[]>;
    getBlockData(blockNumber?: number | string): Promise<any>;
    getTransactionData(txHash: string): Promise<any>;
    getActiveListeners(): string[];
    stopAllListeners(): void;
}
