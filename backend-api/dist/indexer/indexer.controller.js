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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.IndexerController = void 0;
const common_1 = require("@nestjs/common");
const indexer_service_1 = require("./indexer.service");
const jwt_auth_guard_1 = require("../auth/jwt-auth.guard");
let IndexerController = class IndexerController {
    constructor(indexerService) {
        this.indexerService = indexerService;
    }
    async indexContractEvents(body) {
        return this.indexerService.indexContractEvents(body.contractAddress, body.abi, body.eventName, body.fromBlock || 0, body.toBlock);
    }
    async getBlockData(blockNumber) {
        const block = isNaN(Number(blockNumber)) ? blockNumber : Number(blockNumber);
        return this.indexerService.getBlockData(block);
    }
    async getTransactionData(txHash) {
        return this.indexerService.getTransactionData(txHash);
    }
    async getTransactionsByAddress(address, body) {
        return this.indexerService.getTransactionsByAddress(address, body.startBlock || 0, body.endBlock);
    }
    getActiveListeners() {
        return {
            activeListeners: this.indexerService.getActiveListeners(),
        };
    }
    stopAllListeners() {
        this.indexerService.stopAllListeners();
        return { message: 'All listeners stopped' };
    }
};
exports.IndexerController = IndexerController;
__decorate([
    (0, common_1.Post)('events'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], IndexerController.prototype, "indexContractEvents", null);
__decorate([
    (0, common_1.Get)('block/:blockNumber'),
    __param(0, (0, common_1.Param)('blockNumber')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], IndexerController.prototype, "getBlockData", null);
__decorate([
    (0, common_1.Get)('transaction/:txHash'),
    __param(0, (0, common_1.Param)('txHash')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], IndexerController.prototype, "getTransactionData", null);
__decorate([
    (0, common_1.Get)('address/:address'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __param(0, (0, common_1.Param)('address')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], IndexerController.prototype, "getTransactionsByAddress", null);
__decorate([
    (0, common_1.Get)('listeners'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], IndexerController.prototype, "getActiveListeners", null);
__decorate([
    (0, common_1.Post)('listeners/stop-all'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], IndexerController.prototype, "stopAllListeners", null);
exports.IndexerController = IndexerController = __decorate([
    (0, common_1.Controller)('indexer'),
    __metadata("design:paramtypes", [indexer_service_1.IndexerService])
], IndexerController);
