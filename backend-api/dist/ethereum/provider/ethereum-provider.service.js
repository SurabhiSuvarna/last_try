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
var EthereumProviderService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.EthereumProviderService = void 0;
const common_1 = require("@nestjs/common");
const ethers_1 = require("ethers");
const path = require("path");
const fs = require("fs");
let EthereumProviderService = EthereumProviderService_1 = class EthereumProviderService {
    constructor() {
        this.logger = new common_1.Logger(EthereumProviderService_1.name);
        const config = this.loadConfig();
        const { rpcUrl, chainId } = config;
        if (!rpcUrl || !chainId) {
            throw new Error("Blockchain config not properly defined");
        }
        this.expectedChainId = chainId;
        this.provider = new ethers_1.JsonRpcProvider(rpcUrl);
    }
    loadConfig() {
        try {
            const configPath = path.join(process.cwd(), 'config', 'sepolia.json');
            const configData = fs.readFileSync(configPath, 'utf-8');
            return JSON.parse(configData);
        }
        catch (error) {
            this.logger.error('Failed to load sepolia.json config:', error);
            throw new Error('Blockchain config not found');
        }
    }
    async onModuleInit() {
        const maxRetries = 3;
        const retryDelayMs = 3000;
        for (let attempt = 1; attempt <= maxRetries; attempt++) {
            try {
                const network = await Promise.race([
                    this.provider.getNetwork(),
                    new Promise((_, reject) => setTimeout(() => reject(new Error('RPC timeout')), 10000)),
                ]);
                const actualChainId = Number(network.chainId);
                this.logger.log(`Backend connected to chainId: ${actualChainId}`);
                if (actualChainId !== this.expectedChainId) {
                    throw new Error(`Chain ID mismatch: expected ${this.expectedChainId}, got ${actualChainId}`);
                }
                return;
            }
            catch (err) {
                this.logger.warn(`RPC connection attempt ${attempt}/${maxRetries} failed: ${err === null || err === void 0 ? void 0 : err.message}`);
                if (attempt === maxRetries) {
                    this.logger.error('Could not verify RPC chain ID after max retries. ' +
                        'Blockchain features may be unavailable, but server will continue.');
                    return;
                }
                await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
            }
        }
    }
};
exports.EthereumProviderService = EthereumProviderService;
exports.EthereumProviderService = EthereumProviderService = EthereumProviderService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [])
], EthereumProviderService);
