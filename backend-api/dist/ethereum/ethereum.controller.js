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
exports.EthereumController = void 0;
const common_1 = require("@nestjs/common");
const ethereum_service_1 = require("./ethereum.service");
const jwt_auth_guard_1 = require("../auth/jwt-auth.guard");
let EthereumController = class EthereumController {
    constructor(ethereumService) {
        this.ethereumService = ethereumService;
    }
    async getNetworkInfo() {
        return this.ethereumService.getNetworkInfo();
    }
    async getBalance(address) {
        const balance = await this.ethereumService.getBalance(address);
        return { address, balance };
    }
    async sendTransaction(body) {
        if (body.privateKey) {
            throw new common_1.BadRequestException('Passing private keys to the backend is forbidden. Sign on the client and submit signedTransaction only.');
        }
        return this.ethereumService.relaySignedTransaction(body.signedTransaction);
    }
    async callContract(body) {
        return this.ethereumService.callContract(body.contractAddress, body.abi, body.methodName, body.methodArgs || []);
    }
    async sendContractTransaction(body) {
        if (body.privateKey) {
            throw new common_1.BadRequestException('Passing private keys to the backend is forbidden. Sign on the client and submit signedTransaction only.');
        }
        return this.ethereumService.relaySignedTransaction(body.signedTransaction);
    }
};
exports.EthereumController = EthereumController;
__decorate([
    (0, common_1.Get)('network'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], EthereumController.prototype, "getNetworkInfo", null);
__decorate([
    (0, common_1.Get)('balance/:address'),
    __param(0, (0, common_1.Param)('address')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], EthereumController.prototype, "getBalance", null);
__decorate([
    (0, common_1.Post)('send'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], EthereumController.prototype, "sendTransaction", null);
__decorate([
    (0, common_1.Post)('call'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], EthereumController.prototype, "callContract", null);
__decorate([
    (0, common_1.Post)('transaction'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], EthereumController.prototype, "sendContractTransaction", null);
exports.EthereumController = EthereumController = __decorate([
    (0, common_1.Controller)('ethereum'),
    __metadata("design:paramtypes", [ethereum_service_1.EthereumService])
], EthereumController);
