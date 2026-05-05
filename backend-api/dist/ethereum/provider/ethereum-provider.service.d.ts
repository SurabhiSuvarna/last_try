import { OnModuleInit } from "@nestjs/common";
import { JsonRpcProvider } from "ethers";
export declare class EthereumProviderService implements OnModuleInit {
    private readonly logger;
    readonly provider: JsonRpcProvider;
    private readonly expectedChainId;
    constructor();
    private loadConfig;
    onModuleInit(): Promise<void>;
}
