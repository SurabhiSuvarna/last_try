import { Contract, InterfaceAbi } from "ethers";
import { EthereumProviderService } from "../provider/ethereum-provider.service";
export declare class BaseContractService {
    protected readonly eth: EthereumProviderService;
    constructor(eth: EthereumProviderService);
    protected getContract(address: string, abi: InterfaceAbi): Contract;
}
