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
exports.IpfsController = void 0;
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const multer_1 = require("multer");
const ipfs_service_1 = require("./ipfs.service");
let IpfsController = class IpfsController {
    constructor(ipfsService) {
        this.ipfsService = ipfsService;
    }
    async checkIpfsHealth() {
        return this.ipfsService.checkConnection();
    }
    async uploadEncryptedAsset(file, title, type, content_hash, wallet_address, assigned_nominee_id, asset_id, wrapped_key, recipient_email, request_id, skip_ready_email) {
        if (!file)
            throw new common_1.BadRequestException('Missing file (expected field "file")');
        if (!file.buffer)
            throw new common_1.BadRequestException('File buffer missing.');
        if (!wallet_address)
            throw new common_1.BadRequestException('Missing wallet_address');
        console.log('[uploadEncryptedAsset] Received:', {
            fileName: file.originalname,
            fileSize: file.buffer.length,
            wallet: wallet_address,
            has_wrapped_key: !!wrapped_key,
            asset_id,
            recipient_email,
            request_id,
            skip_ready_email,
        });
        const asset = await this.ipfsService.storeEncryptedAsset({
            owner_id: wallet_address,
            buffer: file.buffer,
            title: title || file.originalname,
            type: type || file.mimetype,
            content_hash,
            assigned_nominee_id,
            asset_id,
            wrapped_key,
            recipient_email,
            request_id,
            skip_ready_email: skip_ready_email === 'true',
        });
        console.log('[uploadEncryptedAsset] Asset saved:', {
            asset_id: asset.asset_id,
            stored_wrapped_key: !!asset.wrapped_key,
            recipient_email: asset.recipient_email,
            request_id: asset.request_id,
        });
        return { asset };
    }
};
exports.IpfsController = IpfsController;
__decorate([
    (0, common_1.Get)('ipfs/health'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], IpfsController.prototype, "checkIpfsHealth", null);
__decorate([
    (0, common_1.Post)('assets'),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('file', {
        storage: (0, multer_1.memoryStorage)(),
        limits: { fileSize: 25 * 1024 * 1024 },
    })),
    __param(0, (0, common_1.UploadedFile)()),
    __param(1, (0, common_1.Body)('title')),
    __param(2, (0, common_1.Body)('type')),
    __param(3, (0, common_1.Body)('content_hash')),
    __param(4, (0, common_1.Body)('wallet_address')),
    __param(5, (0, common_1.Body)('assigned_nominee_id')),
    __param(6, (0, common_1.Body)('asset_id')),
    __param(7, (0, common_1.Body)('wrapped_key')),
    __param(8, (0, common_1.Body)('recipient_email')),
    __param(9, (0, common_1.Body)('request_id')),
    __param(10, (0, common_1.Body)('skip_ready_email')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, String, String, String, String, String, String, String, String]),
    __metadata("design:returntype", Promise)
], IpfsController.prototype, "uploadEncryptedAsset", null);
exports.IpfsController = IpfsController = __decorate([
    (0, common_1.Controller)(),
    __metadata("design:paramtypes", [ipfs_service_1.IpfsService])
], IpfsController);
