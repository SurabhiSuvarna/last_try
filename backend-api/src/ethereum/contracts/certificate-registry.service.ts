import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InterfaceAbi } from "ethers";
import * as fs from "fs";
import * as path from "path";
import { BaseContractService } from "./base-contract.service";

const CertificateRegistryABI = require("../abis/CertificateRegistry.json") as InterfaceAbi;
const LEGACY_CERTIFICATE_REGISTRY_ADDRESS =
  "0xe4601277f25A2492aEE498B2C5eC95ccdBf34687";

interface CertificateMatch {
  certificateId: string;
  state: number;
  valid: boolean;
}

interface RegistryCertificateHit {
  registryAddress: string;
  certificateId: string;
}

const CERTIFICATE_STATE = {
  ACTIVE: 1,
  REVOKED: 2,
} as const;

type SepoliaConfig = {
  contracts?: {
    CertificateRegistry?: {
      address?: string;
      deployBlock?: number;
    };
  };
};

function loadSepoliaConfig(): SepoliaConfig | null {
  try {
    const configPath = path.join(process.cwd(), "config", "sepolia.json");
    const configData = fs.readFileSync(configPath, "utf-8");
    return JSON.parse(configData) as SepoliaConfig;
  } catch {
    return null;
  }
}

const SEPOLIA_CONFIG = loadSepoliaConfig();

export interface CommitmentVerification {
  commitmentHash: string;
  matches: CertificateMatch[];
  valid: boolean;
  activeCertificateId: string | null;
}

@Injectable()
export class CertificateRegistryService extends BaseContractService {
  private readonly address: string;
  private readonly verificationAddresses: string[];
  private readonly deployBlock: number;
  private readonly maxBlockRange: number;
  private readonly minBlockRange: number;
  private readonly maxFetchRetries: number;
  private readonly retryBaseDelayMs: number;
  private readonly debugEnabled: boolean;
  private readonly verificationCache = new Map<
    string,
    { expiresAt: number; value: CommitmentVerification }
  >();
  private readonly verificationCacheTtlMs = 120_000;

  constructor(
    base: BaseContractService,
    config: ConfigService,
  ) {
    super(base["eth"]);
    this.address =
      config.get<string>("CERTIFICATE_REGISTRY_ADDRESS") ||
      SEPOLIA_CONFIG?.contracts?.CertificateRegistry?.address ||
      LEGACY_CERTIFICATE_REGISTRY_ADDRESS;
    const configuredLegacyAddresses =
      config.get<string>("CERTIFICATE_REGISTRY_LEGACY_ADDRESSES") || "";
    const allAddresses = [
      this.address,
      ...configuredLegacyAddresses
        .split(",")
        .map((value) => value.trim())
        .filter((value) => !!value),
      LEGACY_CERTIFICATE_REGISTRY_ADDRESS,
    ];
    this.verificationAddresses = Array.from(
      new Set(
        allAddresses
          .filter((value): value is string => typeof value === "string" && value.length > 0)
          .map((value) => value.toLowerCase()),
      ),
    );
    const configuredDeployBlock = Number(
      config.get<string>("CERTIFICATE_REGISTRY_DEPLOY_BLOCK") ||
      config.get<string>("CERTIFICATE_DEPLOY_BLOCK") ||
      SEPOLIA_CONFIG?.contracts?.CertificateRegistry?.deployBlock ||
      0,
    );
    this.deployBlock = Number.isFinite(configuredDeployBlock) && configuredDeployBlock > 0
      ? configuredDeployBlock
      : 0;

    const configuredChunkSize = Number(
      config.get<string>("CERTIFICATE_LOG_CHUNK_SIZE") ||
      config.get<string>("LOG_CHUNK_SIZE") ||
      10000,
    );
    this.maxBlockRange = Number.isFinite(configuredChunkSize) && configuredChunkSize > 0
      ? configuredChunkSize
      : 10000;
    const configuredMinChunkSize = Number(
      config.get<string>("CERTIFICATE_LOG_MIN_CHUNK_SIZE") ||
      config.get<string>("LOG_MIN_CHUNK_SIZE") ||
      250,
    );
    const computedMinChunkSize =
      Number.isFinite(configuredMinChunkSize) && configuredMinChunkSize > 0
        ? configuredMinChunkSize
        : 250;
    this.minBlockRange = Math.min(this.maxBlockRange, computedMinChunkSize);
    const configuredRetries = Number(
      config.get<string>("CERTIFICATE_LOG_FETCH_RETRIES") ||
      config.get<string>("LOG_FETCH_RETRIES") ||
      3,
    );
    this.maxFetchRetries = Number.isFinite(configuredRetries) && configuredRetries >= 0
      ? Math.floor(configuredRetries)
      : 3;
    const configuredRetryBaseDelay = Number(
      config.get<string>("CERTIFICATE_LOG_RETRY_BASE_DELAY_MS") ||
      config.get<string>("LOG_RETRY_BASE_DELAY_MS") ||
      350,
    );
    this.retryBaseDelayMs =
      Number.isFinite(configuredRetryBaseDelay) && configuredRetryBaseDelay > 0
        ? configuredRetryBaseDelay
        : 350;
    const debugFlag = (config.get<string>("CERT_DEBUG_LOGS") || "").toLowerCase();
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

  private contract() {
    return this.getContract(this.address, CertificateRegistryABI);
  }

  private async getLogsChunked(filter: { address: string; topics?: Array<string | string[] | null> }) {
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

    // Fast path: many providers can answer indexed topic scans over wide ranges efficiently.
    // If provider rejects wide ranges, we fall back to adaptive chunking below.
    try {
      const logs = await this.fetchLogsWithRetry(baseFilter, startBlock, latest);
      this.debug("logs:fetch:indexed:ok", { count: logs.length });
      return logs;
    } catch (error) {
      this.debug("logs:fetch:indexed:fallback", {
        reason: this.extractErrorMessage(error),
      });
    }

    const logs: any[] = [];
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
      } catch (error) {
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

  private async fetchLogsWithRetry(
    filter: { address: string; topics?: Array<string | string[] | null> },
    fromBlock: number,
    toBlock: number,
  ): Promise<any[]> {
    const provider = this.eth.provider;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxFetchRetries; attempt += 1) {
      try {
        return await provider.getLogs({
          ...filter,
          fromBlock,
          toBlock,
        });
      } catch (error) {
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

  private isRetryableLogFetchError(error: unknown): boolean {
    const message = this.extractErrorMessage(error).toLowerCase();
    if (!message) {
      return false;
    }
    return (
      message.includes("etimedout") ||
      message.includes("timeout") ||
      message.includes("429") ||
      message.includes("rate limit") ||
      message.includes("econnreset") ||
      message.includes("temporarily unavailable")
    );
  }

  private extractErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message || error.name;
    }
    if (typeof error === "string") {
      return error;
    }
    try {
      return JSON.stringify(error);
    } catch {
      return "unknown error";
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private normalizeCommitmentHash(commitmentHash: string): string {
    const hex = commitmentHash.startsWith("0x")
      ? commitmentHash.toLowerCase()
      : `0x${commitmentHash.toLowerCase()}`;
    if (!/^0x[0-9a-f]{64}$/.test(hex)) {
      throw new Error("InvalidInput");
    }
    return hex;
  }

  private pruneVerificationCache(): void {
    const now = Date.now();
    for (const [key, entry] of this.verificationCache.entries()) {
      if (entry.expiresAt <= now) {
        this.verificationCache.delete(key);
      }
    }
  }

  /**
   * Evict the cached verification result for a given commitment hash.
   * Call this after an on-chain revocation so the next public view
   * re-reads fresh state from the chain immediately.
   */
  invalidateVerificationCache(commitmentHash: string): void {
    try {
      const normalized = this.normalizeCommitmentHash(commitmentHash);
      this.verificationCache.delete(normalized);
      this.debug("cache:invalidate", { commitmentHash: this.shortToken(normalized) });
    } catch {
      // Ignore if the hash is in an unexpected format.
    }
  }

  private async getCommitmentHitsForRegistry(
    registryAddress: string,
    normalizedCommitmentHash: string,
  ): Promise<RegistryCertificateHit[]> {
    const contract = this.getContract(registryAddress, CertificateRegistryABI) as any;
    const issuedEvent = contract.interface.getEvent("CertificateIssued");
    const topics = contract.interface.encodeFilterTopics(issuedEvent, [
      null,
      normalizedCommitmentHash,
      null,
    ]) as Array<string | string[] | null>;
    const logs = await this.getLogsChunked({
      address: registryAddress,
      topics,
    });

    const hits: RegistryCertificateHit[] = [];
    for (const log of logs) {
      const rawTopicCertificateId = log.topics?.[1];
      if (rawTopicCertificateId) {
        hits.push({
          registryAddress,
          certificateId: BigInt(rawTopicCertificateId).toString(),
        });
        continue;
      }

      const parsed = contract.interface.parseLog(log);
      const rawId = parsed?.args?.certificateId;
      if (rawId !== undefined && rawId !== null) {
        hits.push({
          registryAddress,
          certificateId: rawId.toString(),
        });
      }
    }

    return hits;
  }

  async getCertificateState(certificateId: bigint): Promise<number> {
    const state = await this.contract().getCertificateState(certificateId);
    return Number(state);
  }

  async isCertificateValid(certificateId: bigint): Promise<boolean> {
    return await this.contract().isCertificateValid(certificateId);
  }

  async getCertificateStateAtBlock(
    certificateId: bigint,
    blockNumber: number,
  ): Promise<number> {
    const contract = this.getContract(
      this.address,
      CertificateRegistryABI,
    );
  
    const state = await contract.getCertificateState(
      certificateId,
      { blockTag: blockNumber },
    );
  
    return Number(state);
  }
  
  async isCertificateValidAtBlock(
    certificateId: bigint,
    blockNumber: number,
  ): Promise<boolean> {
    const contract = this.getContract(
      this.address,
      CertificateRegistryABI,
    );
  
    return await contract.isCertificateValid(
      certificateId,
      { blockTag: blockNumber },
    );
  }

  async getCommitmentHash(certificateId: bigint): Promise<string> {
    const hash = await this.contract().getCommitmentHash(certificateId);
    return hash;
  }

  async verifyCommitmentHash(commitmentHash: string): Promise<CommitmentVerification> {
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
    let perRegistryHits: RegistryCertificateHit[] = [];

    if (primaryAddress) {
      perRegistryHits = await this.getCommitmentHitsForRegistry(
        primaryAddress,
        normalized,
      );
    }

    // Only scan fallback registries if primary has no commitment hit.
    if (perRegistryHits.length === 0 && fallbackAddresses.length > 0) {
      const fallbackHits = await Promise.all(
        fallbackAddresses.map((registryAddress) =>
          this.getCommitmentHitsForRegistry(registryAddress, normalized),
        ),
      );
      perRegistryHits = fallbackHits.flat();
    }

    const uniqueHits = Array.from(
      new Map(
        perRegistryHits.map((entry) => [
          `${entry.registryAddress}:${entry.certificateId}`,
          entry,
        ]),
      ).values(),
    );
    this.debug("verify:logs-parsed", {
      commitmentHash: this.shortToken(normalized),
      logCount: perRegistryHits.length,
      uniqueIds: uniqueHits.length,
    });

    const matches = (
      await Promise.all(
        uniqueHits.map(async ({ registryAddress, certificateId }) => {
          try {
            const contract = this.getContract(registryAddress, CertificateRegistryABI) as any;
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
            } satisfies CertificateMatch;
          } catch {
            return null;
          }
        }),
      )
    ).filter((entry): entry is CertificateMatch => entry !== null);

    // A certificate is considered viewable if it is not revoked.
    // Prefer Active records; fall back to Issued if activation hasn't occurred yet.
    const usable =
      matches.find((entry) => entry.state === CERTIFICATE_STATE.ACTIVE) ||
      matches.find((entry) => entry.state !== CERTIFICATE_STATE.REVOKED);
    const value: CommitmentVerification = {
      commitmentHash: normalized,
      matches,
      valid: !!usable,
      activeCertificateId: usable?.certificateId ?? null,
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

  async verifyCommitmentHashByCertificateId(
    commitmentHash: string,
    certificateId: string | bigint,
  ): Promise<CommitmentVerification> {
    const normalized = this.normalizeCommitmentHash(commitmentHash);
    const certId = typeof certificateId === "bigint" ? certificateId : BigInt(certificateId);
    const certIdString = certId.toString();

    for (const registryAddress of this.verificationAddresses) {
      try {
        const contract = this.getContract(registryAddress, CertificateRegistryABI) as any;
        const chainCommitment = (await contract.getCommitmentHash(certId)).toLowerCase();
        if (chainCommitment !== normalized) {
          continue;
        }

        const [stateRaw, chainValid] = await Promise.all([
          contract.getCertificateState(certId),
          contract.isCertificateValid(certId),
        ]);
        const state = Number(stateRaw);
        const usable =
          state === CERTIFICATE_STATE.ACTIVE || state !== CERTIFICATE_STATE.REVOKED;
        return {
          commitmentHash: normalized,
          matches: [{ certificateId: certIdString, state, valid: chainValid }],
          valid: usable,
          activeCertificateId: usable ? certIdString : null,
        };
      } catch {
        // Try next registry (if any).
      }
    }

    return {
      commitmentHash: normalized,
      matches: [],
      valid: false,
      activeCertificateId: null,
    };
  }

  private debug(event: string, payload?: Record<string, unknown>): void {
    if (!this.debugEnabled) {
      return;
    }
    console.log("[CertificateRegistryService]", event, payload || {});
  }

  private shortToken(value: string): string {
    if (value.length <= 12) return value;
    return `${value.slice(0, 10)}...${value.slice(-6)}`;
  }

  async getAllCertificateIds(): Promise<bigint[]> {
    // Get the total number of certificates by checking events or using a counter
    // For now, we'll query by trying to get certificates until we hit an error
    const certificateIds: bigint[] = [];
    let id = BigInt(1);
    
    try {
      // Try to get certificates up to a reasonable limit
      while (id <= BigInt(1000)) {
        try {
          // Check if certificate exists by trying to get its state
          await this.contract().getCertificateState(id);
          certificateIds.push(id);
        } catch {
          // Certificate doesn't exist, stop if we've hit a gap
          if (certificateIds.length > 0) {
            break;
          }
        }
        id = id + BigInt(1);
      }
    } catch (error) {
      // Return what we found
    }
    
    return certificateIds;
  }

  async getAllCertificates(): Promise<Array<{ id: bigint; hash: string; state: number }>> {
    const ids = await this.getAllCertificateIds();
    const certificates = [];
    
    for (const id of ids) {
      try {
        const hash = await this.getCommitmentHash(id);
        const state = await this.getCertificateState(id);
        certificates.push({ id, hash, state });
      } catch (error) {
        // Skip certificates that can't be retrieved
      }
    }
    
    return certificates;
  }

}
