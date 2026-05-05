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
var IndexerService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.IndexerService = void 0;
const common_1 = require("@nestjs/common");
const ethers_1 = require("ethers");
const path = require("path");
const fs = require("fs");
let IndexerService = IndexerService_1 = class IndexerService {
    constructor() {
        this.logger = new common_1.Logger(IndexerService_1.name);
        this.provider = null;
        this.eventListeners = new Map();
        this.maxBlockRange = this.getPositiveNumberFromEnv('INDEXER_LOG_CHUNK_SIZE', 500);
        this.minBlockRange = Math.min(this.maxBlockRange, this.getPositiveNumberFromEnv('INDEXER_LOG_MIN_CHUNK_SIZE', 100));
        this.maxFetchRetries = this.getNonNegativeIntegerFromEnv('INDEXER_LOG_FETCH_RETRIES', 3);
        this.retryBaseDelayMs = this.getPositiveNumberFromEnv('INDEXER_LOG_RETRY_BASE_DELAY_MS', 300);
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
            this.logger.log(`Indexer service initialized with RPC: ${rpcUrl} (Chain ID: ${chainId})`);
        }
        catch (error) {
            this.logger.error('Failed to initialize provider:', error);
        }
    }
    getPositiveNumberFromEnv(name, fallback) {
        const raw = process.env[name];
        if (!raw)
            return fallback;
        const parsed = Number(raw);
        if (!Number.isFinite(parsed) || parsed <= 0)
            return fallback;
        return parsed;
    }
    getNonNegativeIntegerFromEnv(name, fallback) {
        const raw = process.env[name];
        if (!raw)
            return fallback;
        const parsed = Number(raw);
        if (!Number.isFinite(parsed) || parsed < 0)
            return fallback;
        return Math.floor(parsed);
    }
    resolveToBlockNumber(toBlock) {
        if (toBlock === undefined)
            return null;
        if (toBlock === 'latest')
            return null;
        const parsed = typeof toBlock === 'string' ? Number.parseInt(toBlock, 10) : toBlock;
        return Number.isFinite(parsed) ? parsed : null;
    }
    async getLogsChunked(filter, fromBlock, toBlock) {
        if (!this.provider) {
            throw new Error('Provider not initialized');
        }
        const latest = toBlock === undefined || toBlock === 'latest';
        const resolvedToBlock = latest
            ? await this.provider.getBlockNumber()
            : this.resolveToBlockNumber(toBlock);
        if (resolvedToBlock === null) {
            throw new Error(`Invalid toBlock value: ${toBlock}`);
        }
        if (fromBlock > resolvedToBlock) {
            return [];
        }
        const logs = [];
        let start = fromBlock;
        let chunkSize = this.maxBlockRange;
        while (start <= resolvedToBlock) {
            const end = Math.min(start + chunkSize - 1, resolvedToBlock);
            const chunkStartedAt = Date.now();
            try {
                const chunk = await this.fetchLogsWithRetry(filter, start, end);
                logs.push(...chunk);
                this.logger.debug(`logs:fetch:chunk from=${start} to=${end} size=${chunkSize} count=${chunk.length} total=${logs.length} durationMs=${Date.now() - chunkStartedAt}`);
                if (chunk.length === 0 && chunkSize < this.maxBlockRange) {
                    chunkSize = Math.min(this.maxBlockRange, chunkSize * 2);
                }
                start = end + 1;
            }
            catch (error) {
                if (chunkSize > this.minBlockRange) {
                    const nextChunkSize = Math.max(this.minBlockRange, Math.floor(chunkSize / 2));
                    this.logger.warn(`logs:fetch:chunk:shrink from=${start} to=${end} size=${chunkSize} next=${nextChunkSize} reason=${this.extractErrorMessage(error)}`);
                    chunkSize = nextChunkSize;
                    continue;
                }
                throw error;
            }
        }
        return logs;
    }
    async fetchLogsWithRetry(filter, fromBlock, toBlock) {
        if (!this.provider) {
            throw new Error('Provider not initialized');
        }
        let lastError;
        for (let attempt = 0; attempt <= this.maxFetchRetries; attempt += 1) {
            try {
                const chunkFilter = {
                    ...filter,
                    fromBlock,
                    toBlock,
                };
                return await this.provider.getLogs(chunkFilter);
            }
            catch (error) {
                lastError = error;
                const retryable = this.isRetryableLogFetchError(error);
                if (!retryable || attempt >= this.maxFetchRetries) {
                    throw error;
                }
                const jitterMs = Math.floor(Math.random() * 120);
                const delayMs = this.retryBaseDelayMs * 2 ** attempt + jitterMs;
                this.logger.warn(`logs:fetch:retry from=${fromBlock} to=${toBlock} attempt=${attempt + 1}/${this.maxFetchRetries + 1} delayMs=${delayMs} reason=${this.extractErrorMessage(error)}`);
                await this.sleep(delayMs);
            }
        }
        throw lastError instanceof Error ? lastError : new Error('Failed to fetch logs');
    }
    isRetryableLogFetchError(error) {
        const message = this.extractErrorMessage(error).toLowerCase();
        if (!message) {
            return false;
        }
        return (message.includes('etimedout') ||
            message.includes('timeout') ||
            message.includes('429') ||
            message.includes('rate limit') ||
            message.includes('econnreset') ||
            message.includes('temporarily unavailable'));
    }
    extractErrorMessage(error) {
        if (error instanceof Error)
            return error.message || error.name;
        if (typeof error === 'string')
            return error;
        try {
            return JSON.stringify(error);
        }
        catch {
            return 'unknown error';
        }
    }
    sleep(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }
    async indexContractEvents(contractAddress, abi, eventName, fromBlock = 0, toBlock) {
        try {
            if (!this.provider) {
                throw new Error('Provider not initialized');
            }
            const contract = new ethers_1.Contract(contractAddress, abi, this.provider);
            const filter = contract.filters[eventName]();
            const events = await this.getLogsChunked({
                address: contractAddress,
                topics: filter.topics,
            }, fromBlock, toBlock || 'latest');
            const parsedEvents = events.map((log) => {
                try {
                    return contract.interface.parseLog(log);
                }
                catch (error) {
                    this.logger.warn(`Failed to parse log: ${error}`);
                    return null;
                }
            });
            this.logger.log(`Indexed ${parsedEvents.length} ${eventName} events from block ${fromBlock} to ${toBlock || 'latest'}`);
            return parsedEvents.filter((event) => event !== null);
        }
        catch (error) {
            this.logger.error(`Failed to index contract events for ${eventName}:`, error);
            throw error;
        }
    }
    async watchContractEvents(contractAddress, abi, eventName, callback) {
        try {
            if (!this.provider) {
                throw new Error('Provider not initialized');
            }
            const contract = new ethers_1.Contract(contractAddress, abi, this.provider);
            const listener = (...args) => {
                callback(args);
            };
            contract.on(eventName, listener);
            const key = `${contractAddress}-${eventName}`;
            this.eventListeners.set(key, true);
            this.logger.log(`Started watching ${eventName} events on ${contractAddress}`);
            return {
                stop: () => {
                    contract.removeListener(eventName, listener);
                    this.eventListeners.delete(key);
                    this.logger.log(`Stopped watching ${eventName} events`);
                },
            };
        }
        catch (error) {
            this.logger.error(`Failed to watch contract events for ${eventName}:`, error);
            throw error;
        }
    }
    async getTransactionsByAddress(address, startBlock = 0, endBlock) {
        try {
            if (!this.provider) {
                throw new Error('Provider not initialized');
            }
            const filter = {
                address,
            };
            const logs = await this.getLogsChunked(filter, startBlock, endBlock || 'latest');
            this.logger.log(`Found ${logs.length} transactions for ${address} from block ${startBlock} to ${endBlock || 'latest'}`);
            return logs;
        }
        catch (error) {
            this.logger.error(`Failed to get transactions for address:`, error);
            throw error;
        }
    }
    async getBlockData(blockNumber = 'latest') {
        try {
            if (!this.provider) {
                throw new Error('Provider not initialized');
            }
            const block = await this.provider.getBlock(blockNumber);
            return block;
        }
        catch (error) {
            this.logger.error(`Failed to get block data:`, error);
            throw error;
        }
    }
    async getTransactionData(txHash) {
        try {
            if (!this.provider) {
                throw new Error('Provider not initialized');
            }
            const tx = await this.provider.getTransaction(txHash);
            const receipt = await this.provider.getTransactionReceipt(txHash);
            return {
                transaction: tx,
                receipt,
            };
        }
        catch (error) {
            this.logger.error(`Failed to get transaction data:`, error);
            throw error;
        }
    }
    getActiveListeners() {
        return Array.from(this.eventListeners.keys());
    }
    stopAllListeners() {
        this.eventListeners.clear();
        this.logger.log('Stopped all event listeners');
    }
};
exports.IndexerService = IndexerService;
exports.IndexerService = IndexerService = IndexerService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [])
], IndexerService);
