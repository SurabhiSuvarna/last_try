import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Asset } from './asset.entity';
import { randomBytes } from 'crypto';

@Injectable()
export class AssetService {
  constructor(
    @InjectRepository(Asset)
    private readonly assetRepo: Repository<Asset>,
  ) {}

  /**
   * Get all assets by owner wallet address
   */
async getAssetsByOwner(owner_id: string): Promise<Asset[]> {
  return await this.assetRepo
    .createQueryBuilder('asset')
    .where('LOWER(asset.owner_id) = :owner_id', { owner_id: owner_id.toLowerCase() })
    .orderBy('asset.created_at', 'DESC')
    .getMany();
}
  /**
   * Get all assets by requester email (for holder certificates)
   */
  async getAssetsByRecipientEmail(recipient_email: string): Promise<Asset[]> {
  return await this.assetRepo.find({
    where: { recipient_email },
    order: { created_at: 'DESC' },
  });
}

  /**
   * Get a single asset by ID
   */
  async getAssetById(asset_id: string): Promise<Asset | null> {
    return await this.assetRepo.findOne({
      where: { asset_id },
    });
  }

  /**
   * Get asset by share token (public access)
   */
  async getAssetByShareToken(share_token: string): Promise<Asset | null> {
    return await this.assetRepo.findOne({
      where: { share_token },
    });
  }

  async bindCertificateId(asset_id: string, certificate_id: string): Promise<Asset> {
    const asset = await this.getAssetById(asset_id);
    if (!asset) {
      throw new NotFoundException('Asset not found');
    }

    asset.certificate_id = certificate_id;
    return await this.assetRepo.save(asset);
  }

  /**
   * Generate a unique share token
   */
  private generateShareToken(): string {
    return randomBytes(32).toString('hex');
  }

  /**
   * Generate and save share token for an asset
   */
  async generateShareLink(asset_id: string): Promise<string> {
    const asset = await this.getAssetById(asset_id);
    if (!asset) {
      throw new NotFoundException('Asset not found');
    }

    let share_token = this.generateShareToken();
    let attempt = 0;

    while (attempt < 5) {
      const existing = await this.assetRepo.findOne({ where: { share_token } });
      if (!existing) break;
      share_token = this.generateShareToken();
      attempt++;
    }

    asset.share_token = share_token;
    await this.assetRepo.save(asset);

    return share_token;
  }

  /**
   * Get or create share link for an asset
   */
  async getOrCreateShareLink(asset_id: string): Promise<string> {
    const asset = await this.getAssetById(asset_id);
    if (!asset) {
      throw new NotFoundException('Asset not found');
    }

    if (asset.share_token) {
      return asset.share_token;
    }

    return await this.generateShareLink(asset_id);
  }
}