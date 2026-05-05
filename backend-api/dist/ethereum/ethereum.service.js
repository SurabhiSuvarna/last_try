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
var EthereumService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.EthereumService = void 0;
const common_1 = require("@nestjs/common");
const ethers_1 = require("ethers");
const path = require("path");
const fs = require("fs");
let EthereumService = EthereumService_1 = class EthereumService {
    constructor() {
        this.logger = new common_1.Logger(EthereumService_1.name);
        this.provider = null;
        this.initializeProvider();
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
    initializeProvider() {
        try {
            const config = this.loadConfig();
            const { rpcUrl, chainId } = config;
            if (!rpcUrl || !chainId) {
                throw new Error('Blockchain config not properly defined');
            }
            this.provider = new ethers_1.ethers.JsonRpcProvider(rpcUrl);
            this.logger.log(`Ethereum service initialized with RPC: ${rpcUrl} (Chain ID: ${chainId})`);
        }
        catch (error) {
            this.logger.error('Failed to initialize provider:', error);
        }
    }
    async getBalance(address) {
        try {
            if (!this.provider) {
                throw new Error('Provider not initialized');
            }
            const balance = await this.provider.getBalance(address);
            return ethers_1.ethers.formatEther(balance);
        }
        catch (error) {
            this.logger.error(`Failed to get balance for ${address}:`, error);
            throw error;
        }
    }
    async relaySignedTransaction(signedTransaction) {
        try {
            if (!this.provider) {
                throw new Error('Provider not initialized');
            }
            if (!(signedTransaction === null || signedTransaction === void 0 ? void 0 : signedTransaction.trim())) {
                throw new common_1.BadRequestException('signedTransaction is required');
            }
            const txResponse = await this.provider.broadcastTransaction(signedTransaction.trim());
            const receipt = await txResponse.wait();
            this.logger.log(`Relayed signed transaction: ${txResponse.hash}`);
            return receipt;
        }
        catch (error) {
            this.logger.error('Failed to relay signed transaction:', error);
            throw error;
        }
    }
    async callContract(contractAddress, abi, methodName, methodArgs = []) {
        try {
            if (!this.provider) {
                throw new Error('Provider not initialized');
            }
            const contract = new ethers_1.Contract(contractAddress, abi, this.provider);
            const result = await contract[methodName](...methodArgs);
            return result;
        }
        catch (error) {
            this.logger.error(`Failed to call contract method ${methodName}:`, error);
            throw error;
        }
    }
    async getNetworkInfo() {
        try {
            if (!this.provider) {
                throw new Error('Provider not initialized');
            }
            const network = await this.provider.getNetwork();
            const blockNumber = await this.provider.getBlockNumber();
            return {
                chainId: network.chainId,
                name: network.name,
                blockNumber,
            };
        }
        catch (error) {
            this.logger.error('Failed to get network info:', error);
            throw error;
        }
    }
};
exports.EthereumService = EthereumService;
exports.EthereumService = EthereumService = EthereumService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [])
], EthereumService);
