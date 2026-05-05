import { BaseContractService } from "./base-contract.service";
import { Address, Role } from "../types/protocol.types";
import { ConfigService } from "@nestjs/config";
export declare class RoleRegistryService extends BaseContractService {
    private readonly address;
    constructor(base: BaseContractService, config: ConfigService);
    private contract;
    hasRole(subject: Address, scopeId: bigint, role: Role): Promise<boolean>;
    hasRoleAtBlock(subject: Address, scopeId: bigint, role: Role, blockNumber: number): Promise<boolean>;
}
