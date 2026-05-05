export declare class EthereumService {
    private readonly logger;
    private provider;
    constructor();
    private loadConfig;
    private initializeProvider;
    getBalance(address: string): Promise<string>;
    relaySignedTransaction(signedTransaction: string): Promise<any>;
    callContract(contractAddress: string, abi: any, methodName: string, methodArgs?: any[]): Promise<any>;
    getNetworkInfo(): Promise<any>;
}
