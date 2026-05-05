"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CaseRegistryService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const CaseRegistry_json_1 = require("../abis/CaseRegistry.json");
const base_contract_service_1 = require("./base-contract.service");
let CaseRegistryService = class CaseRegistryService extends base_contract_service_1.BaseContractService {
    constructor(base, config) {
        super(base["eth"]);
        this.address = config.get("CASE_REGISTRY_ADDRESS");
    }
    contract() {
        return this.getContract(this.address, CaseRegistry_json_1.default);
    }
    async getCaseState(caseId) {
        const state = await this.contract().getCaseState(caseId);
        return Number(state);
    }
    async getReviewOutcome(caseId) {
        return this.contract().getReviewOutcome(caseId);
    }
    async getCaseEvents(caseId, fromBlock) {
        const filter = this.contract().filters.CaseCreated(caseId);
        return this.contract().queryFilter(filter, fromBlock !== null && fromBlock !== void 0 ? fromBlock : 0);
    }
    async getCaseStateAtBlock(caseId, blockNumber) {
        const state = await this.contract().getCaseState(caseId, { blockTag: blockNumber });
        return Number(state);
    }
};
exports.CaseRegistryService = CaseRegistryService;
exports.CaseRegistryService = CaseRegistryService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [base_contract_service_1.BaseContractService,
        config_1.ConfigService])
], CaseRegistryService);
