import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ethers, Contract, Provider } from 'ethers';
import * as path from 'path';
import * as fs from 'fs';

@Injectable()
export class EthereumService {
  private readonly logger = new Logger(EthereumService.name);
  private provider: Provider | null = null;

  constructor() {
    this.initializeProvider();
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

  private initializeProvider() {
    try {
      const config = this.loadConfig();
      const { rpcUrl, chainId } = config;
      
      if (!rpcUrl || !chainId) {
        throw new Error('Blockchain config not properly defined');
      }
      
      this.provider = new ethers.JsonRpcProvider(rpcUrl);
      this.logger.log(`Ethereum service initialized with RPC: ${rpcUrl} (Chain ID: ${chainId})`);
    } catch (error) {
      this.logger.error('Failed to initialize provider:', error);
    }
  }

  async getBalance(address: string): Promise<string> {
    try {
      if (!this.provider) {
        throw new Error('Provider not initialized');
      }
      const balance = await this.provider.getBalance(address);
      return ethers.formatEther(balance);
    } catch (error) {
      this.logger.error(`Failed to get balance for ${address}:`, error);
      throw error;
    }
  }

  async relaySignedTransaction(signedTransaction: string): Promise<any> {
    try {
      if (!this.provider) {
        throw new Error('Provider not initialized');
      }
      if (!signedTransaction?.trim()) {
        throw new BadRequestException('signedTransaction is required');
      }

      const txResponse = await this.provider.broadcastTransaction(
        signedTransaction.trim(),
      );
      const receipt = await txResponse.wait();
      this.logger.log(`Relayed signed transaction: ${txResponse.hash}`);
      return receipt;
    } catch (error) {
      this.logger.error('Failed to relay signed transaction:', error);
      throw error;
    }
  }

  async callContract(
    contractAddress: string,
    abi: any,
    methodName: string,
    methodArgs: any[] = [],
  ): Promise<any> {
    try {
      if (!this.provider) {
        throw new Error('Provider not initialized');
      }

      const contract = new Contract(contractAddress, abi, this.provider);
      const result = await contract[methodName](...methodArgs);
      return result;
    } catch (error) {
      this.logger.error(`Failed to call contract method ${methodName}:`, error);
      throw error;
    }
  }

  async getNetworkInfo(): Promise<any> {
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
    } catch (error) {
      this.logger.error('Failed to get network info:', error);
      throw error;
    }
  }
}
