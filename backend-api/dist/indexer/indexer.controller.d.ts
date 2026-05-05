import { IndexerService } from './indexer.service';
export declare class IndexerController {
    private readonly indexerService;
    constructor(indexerService: IndexerService);
    indexContractEvents(body: {
        contractAddress: string;
        abi: any;
        eventName: string;
        fromBlock?: number;
        toBlock?: number | string;
    }): Promise<any[]>;
    getBlockData(blockNumber: string): Promise<any>;
    getTransactionData(txHash: string): Promise<any>;
    getTransactionsByAddress(address: string, body: {
        startBlock?: number;
        endBlock?: number | string;
    }): Promise<any[]>;
    getActiveListeners(): {
        activeListeners: string[];
    };
    stopAllListeners(): {
        message: string;
    };
}
