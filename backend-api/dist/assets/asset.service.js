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
exports.AssetService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const asset_entity_1 = require("./asset.entity");
const crypto_1 = require("crypto");
let AssetService = class AssetService {
    constructor(assetRepo) {
        this.assetRepo = assetRepo;
    }
    async getAssetsByOwner(owner_id) {
        return await this.assetRepo
            .createQueryBuilder('asset')
            .where('LOWER(asset.owner_id) = :owner_id', { owner_id: owner_id.toLowerCase() })
            .orderBy('asset.created_at', 'DESC')
            .getMany();
    }
    async getAssetsByRecipientEmail(recipient_email) {
        return await this.assetRepo.find({
            where: { recipient_email },
            order: { created_at: 'DESC' },
        });
    }
    async getAssetById(asset_id) {
        return await this.assetRepo.findOne({
            where: { asset_id },
        });
    }
    async getAssetByShareToken(share_token) {
        return await this.assetRepo.findOne({
            where: { share_token },
        });
    }
    async bindCertificateId(asset_id, certificate_id) {
        const asset = await this.getAssetById(asset_id);
        if (!asset) {
            throw new common_1.NotFoundException('Asset not found');
        }
        asset.certificate_id = certificate_id;
        return await this.assetRepo.save(asset);
    }
    generateShareToken() {
        return (0, crypto_1.randomBytes)(32).toString('hex');
    }
    async generateShareLink(asset_id) {
        const asset = await this.getAssetById(asset_id);
        if (!asset) {
            throw new common_1.NotFoundException('Asset not found');
        }
        let share_token = this.generateShareToken();
        let attempt = 0;
        while (attempt < 5) {
            const existing = await this.assetRepo.findOne({ where: { share_token } });
            if (!existing)
                break;
            share_token = this.generateShareToken();
            attempt++;
        }
        asset.share_token = share_token;
        await this.assetRepo.save(asset);
        return share_token;
    }
    async getOrCreateShareLink(asset_id) {
        const asset = await this.getAssetById(asset_id);
        if (!asset) {
            throw new common_1.NotFoundException('Asset not found');
        }
        if (asset.share_token) {
            return asset.share_token;
        }
        return await this.generateShareLink(asset_id);
    }
};
exports.AssetService = AssetService;
exports.AssetService = AssetService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(asset_entity_1.Asset)),
    __metadata("design:paramtypes", [typeorm_2.Repository])
], AssetService);
