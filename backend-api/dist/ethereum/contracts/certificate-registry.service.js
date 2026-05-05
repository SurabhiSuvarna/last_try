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
exports.CertificateRegistryService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const fs = require("fs");
const path = require("path");
const base_contract_service_1 = require("./base-contract.service");
const CertificateRegistryABI = require("../abis/CertificateRegistry.json");
const LEGACY_CERTIFICATE_REGISTRY_ADDRESS = "0xe4601277f25A2492aEE498B2C5eC95ccdBf34687";
const CERTIFICATE_STATE = {
    ACTIVE: 1,
    REVOKED: 2,
};
function loadSepoliaConfig() {
    try {
        const configPath = path.join(process.cwd(), "config", "sepolia.json");
        const configData = fs.readFileSync(configPath, "utf-8");
        return JSON.parse(configData);
    }
    catch {
        return null;
    }
}
const SEPOLIA_CONFIG = loadSepoliaConfig();
let CertificateRegistryService = class CertificateRegistryService extends base_contract_service_1.BaseContractService {
    constructor(base, config) {
        var _a, _b, _c, _d;
        super(base["eth"]);
        this.verificationCache = new Map();
        this.verificationCacheTtlMs = 120000;
        this.address =
            config.get("CERTIFICATE_REGISTRY_ADDRESS") ||
                ((_b = (_a = SEPOLIA_CONFIG === null || SEPOLIA_CONFIG === void 0 ? void 0 : SEPOLIA_CONFIG.contracts) === null || _a === void 0 ? void 0 : _a.CertificateRegistry) === null || _b === void 0 ? void 0 : _b.address) ||
                LEGACY_CERTIFICATE_REGISTRY_ADDRESS;
        const configuredLegacyAddresses = config.get("CERTIFICATE_REGISTRY_LEGACY_ADDRESSES") || "";
        const allAddresses = [
            this.address,
            ...configuredLegacyAddresses
                .split(",")
                .map((value) => value.trim())
                .filter((value) => !!value),
            LEGACY_CERTIFICATE_REGISTRY_ADDRESS,
        ];
        this.verificationAddresses = Array.from(new Set(allAddresses
            .filter((value) => typeof value === "string" && value.length > 0)
            .map((value) => value.toLowerCase())));
        const configuredDeployBlock = Number(config.get("CERTIFICATE_REGISTRY_DEPLOY_BLOCK") ||
            config.get("CERTIFICATE_DEPLOY_BLOCK") ||
            ((_d = (_c = SEPOLIA_CONFIG === null || SEPOLIA_CONFIG === void 0 ? void 0 : SEPOLIA_CONFIG.contracts) === null || _c === void 0 ? void 0 : _c.CertificateRegistry) === null || _d === void 0 ? void 0 : _d.deployBlock) ||
            0);
        this.deployBlock = Number.isFinite(configuredDeployBlock) && configuredDeployBlock > 0
            ? configuredDeployBlock
            : 0;
        const configuredChunkSize = Number(config.get("CERTIFICATE_LOG_CHUNK_SIZE") ||
            config.get("LOG_CHUNK_SIZE") ||
            10000);
        this.maxBlockRange = Number.isFinite(configuredChunkSize) && configuredChunkSize > 0
            ? configuredChunkSize
            : 10000;
        const configuredMinChunkSize = Number(config.get("CERTIFICATE_LOG_MIN_CHUNK_SIZE") ||
            config.get("LOG_MIN_CHUNK_SIZE") ||
            250);
        const computedMinChunkSize = Number.isFinite(configuredMinChunkSize) && configuredMinChunkSize > 0
            ? configuredMinChunkSize
            : 250;
        this.minBlockRange = Math.min(this.maxBlockRange, computedMinChunkSize);
        const configuredRetries = Number(config.get("CERTIFICATE_LOG_FETCH_RETRIES") ||
            config.get("LOG_FETCH_RETRIES") ||
            3);
        this.maxFetchRetries = Number.isFinite(configuredRetries) && configuredRetries >= 0
            ? Math.floor(configuredRetries)
            : 3;
        const configuredRetryBaseDelay = Number(config.get("CERTIFICATE_LOG_RETRY_BASE_DELAY_MS") ||
            config.get("LOG_RETRY_BASE_DELAY_MS") ||
            350);
        this.retryBaseDelayMs =
            Number.isFinite(configuredRetryBaseDelay) && configuredRetryBaseDelay > 0
                ? configuredRetryBaseDelay
                : 350;
        const debugFlag = (config.get("CERT_DEBUG_LOGS") || "").toLowerCase();
        this.debugEnabled = debugFlag === "1" || debugFlag === "true" || process.env.NODE_ENV !== "production";
        this.debug("init", {
            registryAddress: this.address,
            verificationAddresses: this.verificationAddresses,
            deployBlock: this.deployBlock,
            maxBlockRange: this.maxBlockRange,
            minBlockRange: this.minBlockRange,
            maxFetchRetries: this.maxFetchRetries,
            retryBaseDelayMs: this.retryBaseDelayMs,
        });
    }
    contract() {
        return this.getContract(this.address, CertificateRegistryABI);
    }
    async getLogsChunked(filter) {
        const provider = this.eth.provider;
        const latest = await provider.getBlockNumber();
        const startBlock = Math.max(this.deployBlock, 0);
        const totalBlocks = latest - startBlock + 1;
        this.debug("logs:fetch:start", {
            address: filter.address,
            startBlock,
            latestBlock: latest,
            chunkSize: this.maxBlockRange,
        });
        if (startBlock > latest) {
            this.debug("logs:fetch:empty-range", { startBlock, latestBlock: latest });
            return [];
        }
        const baseFilter = {
            address: filter.address,
            topics: filter.topics,
        };
        if (totalBlocks <= this.maxBlockRange) {
            const logs = await this.fetchLogsWithRetry(baseFilter, startBlock, latest);
            this.debug("logs:fetch:single:ok", { count: logs.length });
            return logs;
        }
        try {
            const logs = await this.fetchLogsWithRetry(baseFilter, startBlock, latest);
            this.debug("logs:fetch:indexed:ok", { count: logs.length });
            return logs;
        }
        catch (error) {
            this.debug("logs:fetch:indexed:fallback", {
                reason: this.extractErrorMessage(error),
            });
        }
        const logs = [];
        let start = startBlock;
        let chunkSize = this.maxBlockRange;
        while (start <= latest) {
            const end = Math.min(start + chunkSize - 1, latest);
            const chunkStartedAt = Date.now();
            try {
                const chunk = await this.fetchLogsWithRetry(baseFilter, start, end);
                logs.push(...chunk);
                const durationMs = Date.now() - chunkStartedAt;
                this.debug("logs:fetch:chunk", {
                    fromBlock: start,
                    toBlock: end,
                    chunkSize,
                    durationMs,
                    chunkCount: chunk.length,
                    totalSoFar: logs.length,
                });
                if (chunk.length === 0 && chunkSize < this.maxBlockRange) {
                    const nextChunkSize = Math.min(this.maxBlockRange, chunkSize * 2);
                    this.debug("logs:fetch:chunk:grow", {
                        fromBlock: start,
                        toBlock: end,
                        chunkSize,
                        nextChunkSize,
                    });
                    chunkSize = nextChunkSize;
                }
                start = end + 1;
            }
            catch (error) {
                if (chunkSize > this.minBlockRange) {
                    const nextChunkSize = Math.max(this.minBlockRange, Math.floor(chunkSize / 2));
                    this.debug("logs:fetch:chunk:shrink", {
                        fromBlock: start,
                        toBlock: end,
                        chunkSize,
                        nextChunkSize,
                        reason: this.extractErrorMessage(error),
                    });
                    chunkSize = nextChunkSize;
                    continue;
                }
                throw error;
            }
        }
        this.debug("logs:fetch:chunked:ok", { count: logs.length });
        return logs;
    }
    async fetchLogsWithRetry(filter, fromBlock, toBlock) {
        const provider = this.eth.provider;
        let lastError;
        for (let attempt = 0; attempt <= this.maxFetchRetries; attempt += 1) {
            try {
                return await provider.getLogs({
                    ...filter,
                    fromBlock,
                    toBlock,
                });
            }
            catch (error) {
                lastError = error;
                const retryable = this.isRetryableLogFetchError(error);
                if (!retryable || attempt >= this.maxFetchRetries) {
                    throw error;
                }
                const jitterMs = Math.floor(Math.random() * 120);
                const delayMs = this.retryBaseDelayMs * 2 ** attempt + jitterMs;
                this.debug("logs:fetch:retry", {
                    fromBlock,
                    toBlock,
                    attempt: attempt + 1,
                    maxAttempts: this.maxFetchRetries + 1,
                    delayMs,
                    reason: this.extractErrorMessage(error),
                });
                await this.sleep(delayMs);
            }
        }
        throw lastError instanceof Error ? lastError : new Error("Failed to fetch logs");
    }
    isRetryableLogFetchError(error) {
        const message = this.extractErrorMessage(error).toLowerCase();
        if (!message) {
            return false;
        }
        return (message.includes("etimedout") ||
            message.includes("timeout") ||
            message.includes("429") ||
            message.includes("rate limit") ||
            message.includes("econnreset") ||
            message.includes("temporarily unavailable"));
    }
    extractErrorMessage(error) {
        if (error instanceof Error) {
            return error.message || error.name;
        }
        if (typeof error === "string") {
            return error;
        }
        try {
            return JSON.stringify(error);
        }
        catch {
            return "unknown error";
        }
    }
    sleep(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }
    normalizeCommitmentHash(commitmentHash) {
        const hex = commitmentHash.startsWith("0x")
            ? commitmentHash.toLowerCase()
            : `0x${commitmentHash.toLowerCase()}`;
        if (!/^0x[0-9a-f]{64}$/.test(hex)) {
            throw new Error("InvalidInput");
        }
        return hex;
    }
    pruneVerificationCache() {
        const now = Date.now();
        for (const [key, entry] of this.verificationCache.entries()) {
            if (entry.expiresAt <= now) {
                this.verificationCache.delete(key);
            }
        }
    }
    invalidateVerificationCache(commitmentHash) {
        try {
            const normalized = this.normalizeCommitmentHash(commitmentHash);
            this.verificationCache.delete(normalized);
            this.debug("cache:invalidate", { commitmentHash: this.shortToken(normalized) });
        }
        catch {
        }
    }
    async getCommitmentHitsForRegistry(registryAddress, normalizedCommitmentHash) {
        var _a, _b;
        const contract = this.getContract(registryAddress, CertificateRegistryABI);
        const issuedEvent = contract.interface.getEvent("CertificateIssued");
        const topics = contract.interface.encodeFilterTopics(issuedEvent, [
            null,
            normalizedCommitmentHash,
            null,
        ]);
        const logs = await this.getLogsChunked({
            address: registryAddress,
            topics,
        });
        const hits = [];
        for (const log of logs) {
            const rawTopicCertificateId = (_a = log.topics) === null || _a === void 0 ? void 0 : _a[1];
            if (rawTopicCertificateId) {
                hits.push({
                    registryAddress,
                    certificateId: BigInt(rawTopicCertificateId).toString(),
                });
                continue;
            }
            const parsed = contract.interface.parseLog(log);
            const rawId = (_b = parsed === null || parsed === void 0 ? void 0 : parsed.args) === null || _b === void 0 ? void 0 : _b.certificateId;
            if (rawId !== undefined && rawId !== null) {
                hits.push({
                    registryAddress,
                    certificateId: rawId.toString(),
                });
            }
        }
        return hits;
    }
    async getCertificateState(certificateId) {
        const state = await this.contract().getCertificateState(certificateId);
        return Number(state);
    }
    async isCertificateValid(certificateId) {
        return await this.contract().isCertificateValid(certificateId);
    }
    async getCertificateStateAtBlock(certificateId, blockNumber) {
        const contract = this.getContract(this.address, CertificateRegistryABI);
        const state = await contract.getCertificateState(certificateId, { blockTag: blockNumber });
        return Number(state);
    }
    async isCertificateValidAtBlock(certificateId, blockNumber) {
        const contract = this.getContract(this.address, CertificateRegistryABI);
        return await contract.isCertificateValid(certificateId, { blockTag: blockNumber });
    }
    async getCommitmentHash(certificateId) {
        const hash = await this.contract().getCommitmentHash(certificateId);
        return hash;
    }
    async verifyCommitmentHash(commitmentHash) {
        var _a;
        const startedAt = Date.now();
        const normalized = this.normalizeCommitmentHash(commitmentHash);
        this.debug("verify:start", {
            commitmentHash: this.shortToken(normalized),
        });
        this.pruneVerificationCache();
        const cached = this.verificationCache.get(normalized);
        const now = Date.now();
        if (cached && cached.expiresAt > now) {
            this.debug("verify:cache-hit", {
                commitmentHash: this.shortToken(normalized),
                matches: cached.value.matches.length,
            });
            return cached.value;
        }
        const [primaryAddress, ...fallbackAddresses] = this.verificationAddresses;
        let perRegistryHits = [];
        if (primaryAddress) {
            perRegistryHits = await this.getCommitmentHitsForRegistry(primaryAddress, normalized);
        }
        if (perRegistryHits.length === 0 && fallbackAddresses.length > 0) {
            const fallbackHits = await Promise.all(fallbackAddresses.map((registryAddress) => this.getCommitmentHitsForRegistry(registryAddress, normalized)));
            perRegistryHits = fallbackHits.flat();
        }
        const uniqueHits = Array.from(new Map(perRegistryHits.map((entry) => [
            `${entry.registryAddress}:${entry.certificateId}`,
            entry,
        ])).values());
        this.debug("verify:logs-parsed", {
            commitmentHash: this.shortToken(normalized),
            logCount: perRegistryHits.length,
            uniqueIds: uniqueHits.length,
        });
        const matches = (await Promise.all(uniqueHits.map(async ({ registryAddress, certificateId }) => {
            try {
                const contract = this.getContract(registryAddress, CertificateRegistryABI);
                const certId = BigInt(certificateId);
                const [stateRaw, valid] = await Promise.all([
                    contract.getCertificateState(certId),
                    contract.isCertificateValid(certId),
                ]);
                const state = Number(stateRaw);
                return {
                    certificateId,
                    state,
                    valid,
                };
            }
            catch {
                return null;
            }
        }))).filter((entry) => entry !== null);
        const usable = matches.find((entry) => entry.state === CERTIFICATE_STATE.ACTIVE) ||
            matches.find((entry) => entry.state !== CERTIFICATE_STATE.REVOKED);
        const value = {
            commitmentHash: normalized,
            matches,
            valid: !!usable,
            activeCertificateId: (_a = usable === null || usable === void 0 ? void 0 : usable.certificateId) !== null && _a !== void 0 ? _a : null,
        };
        this.verificationCache.set(normalized, {
            expiresAt: now + this.verificationCacheTtlMs,
            value,
        });
        this.debug("verify:done", {
            commitmentHash: this.shortToken(normalized),
            matches: matches.length,
            valid: value.valid,
            activeCertificateId: value.activeCertificateId,
            durationMs: Date.now() - startedAt,
        });
        return value;
    }
    async verifyCommitmentHashByCertificateId(commitmentHash, certificateId) {
        const normalized = this.normalizeCommitmentHash(commitmentHash);
        const certId = typeof certificateId === "bigint" ? certificateId : BigInt(certificateId);
        const certIdString = certId.toString();
        for (const registryAddress of this.verificationAddresses) {
            try {
                const contract = this.getContract(registryAddress, CertificateRegistryABI);
                const chainCommitment = (await contract.getCommitmentHash(certId)).toLowerCase();
                if (chainCommitment !== normalized) {
                    continue;
                }
                const [stateRaw, chainValid] = await Promise.all([
                    contract.getCertificateState(certId),
                    contract.isCertificateValid(certId),
                ]);
                const state = Number(stateRaw);
                const usable = state === CERTIFICATE_STATE.ACTIVE || state !== CERTIFICATE_STATE.REVOKED;
                return {
                    commitmentHash: normalized,
                    matches: [{ certificateId: certIdString, state, valid: chainValid }],
                    valid: usable,
                    activeCertificateId: usable ? certIdString : null,
                };
            }
            catch {
            }
        }
        return {
            commitmentHash: normalized,
            matches: [],
            valid: false,
            activeCertificateId: null,
        };
    }
    debug(event, payload) {
        if (!this.debugEnabled) {
            return;
        }
        console.log("[CertificateRegistryService]", event, payload || {});
    }
    shortToken(value) {
        if (value.length <= 12)
            return value;
        return `${value.slice(0, 10)}...${value.slice(-6)}`;
    }
    async getAllCertificateIds() {
        const certificateIds = [];
        let id = BigInt(1);
        try {
            while (id <= BigInt(1000)) {
                try {
                    await this.contract().getCertificateState(id);
                    certificateIds.push(id);
                }
                catch {
                    if (certificateIds.length > 0) {
                        break;
                    }
                }
                id = id + BigInt(1);
            }
        }
        catch (error) {
        }
        return certificateIds;
    }
    async getAllCertificates() {
        const ids = await this.getAllCertificateIds();
        const certificates = [];
        for (const id of ids) {
            try {
                const hash = await this.getCommitmentHash(id);
                const state = await this.getCertificateState(id);
                certificates.push({ id, hash, state });
            }
            catch (error) {
            }
        }
        return certificates;
    }
};
exports.CertificateRegistryService = CertificateRegistryService;
exports.CertificateRegistryService = CertificateRegistryService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [base_contract_service_1.BaseContractService,
        config_1.ConfigService])
], CertificateRegistryService);
