import { EthereumService } from './ethereum.service';
export declare class EthereumController {
    private readonly ethereumService;
    constructor(ethereumService: EthereumService);
    getNetworkInfo(): Promise<any>;
    getBalance(address: string): Promise<{
        address: string;
        balance: string;
    }>;
    sendTransaction(body: {
        signedTransaction: string;
        privateKey?: string;
    }): Promise<any>;
    callContract(body: {
        contractAddress: string;
        abi: any;
        methodName: string;
        methodArgs?: any[];
    }): Promise<any>;
    sendContractTransaction(body: {
        signedTransaction: string;
        privateKey?: string;
    }): Promise<any>;
}
