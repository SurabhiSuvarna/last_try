import { Injectable, OnModuleInit, Logger } from "@nestjs/common";
import { JsonRpcProvider } from "ethers";
import * as path from 'path';
import * as fs from 'fs';

@Injectable()
export class EthereumProviderService implements OnModuleInit {
  private readonly logger = new Logger(EthereumProviderService.name);
  public readonly provider: JsonRpcProvider;
  private readonly expectedChainId: number;

  constructor() {
    const config = this.loadConfig();
    const { rpcUrl, chainId } = config;
    if (!rpcUrl || !chainId) {
      throw new Error("Blockchain config not properly defined");
    }
    this.expectedChainId = chainId;
    this.provider = new JsonRpcProvider(rpcUrl);
  }

  private loadConfig() {
    try {
      const configPath = path.join(process.cwd(), 'config', 'sepolia.json');
      const configData = fs.readFileSync(configPath, 'utf-8');
      return JSON.parse(configData);
    } catch (error) {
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
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('RPC timeout')), 10_000)
          ),
        ]);

        const actualChainId = Number(network.chainId);
        this.logger.log(`Backend connected to chainId: ${actualChainId}`);

        if (actualChainId !== this.expectedChainId) {
          throw new Error(
            `Chain ID mismatch: expected ${this.expectedChainId}, got ${actualChainId}`,
          );
        }

        return; // success
      } catch (err: any) {
        this.logger.warn(
          `RPC connection attempt ${attempt}/${maxRetries} failed: ${err?.message}`
        );

        if (attempt === maxRetries) {
          // Don't crash the whole app — just warn and continue
          this.logger.error(
            'Could not verify RPC chain ID after max retries. ' +
            'Blockchain features may be unavailable, but server will continue.'
          );
          return;
        }

        await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
      }
    }
  }
}