import { ConfigService } from "@nestjs/config";
import { BaseContractService } from "./base-contract.service";
import { CaseState, CaseId } from "../types/protocol.types";
export declare class CaseRegistryService extends BaseContractService {
    private readonly address;
    constructor(base: BaseContractService, config: ConfigService);
    private contract;
    getCaseState(caseId: CaseId): Promise<CaseState>;
    getReviewOutcome(caseId: CaseId): Promise<boolean>;
    getCaseEvents(caseId: bigint, fromBlock?: number): Promise<(import("ethers/lib.commonjs").Log | import("ethers/lib.commonjs").EventLog)[]>;
    getCaseStateAtBlock(caseId: bigint, blockNumber: number): Promise<CaseState>;
}
