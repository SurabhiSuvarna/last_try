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
exports.CertificateService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const certificate_entity_1 = require("./certificate.entity");
let CertificateService = class CertificateService {
    constructor(certificateRepository) {
        this.certificateRepository = certificateRepository;
    }
    async findByAssetId(asset_id) {
        return this.certificateRepository.findOne({ where: { asset_id } });
    }
    async update(id, data) {
        const existing = await this.certificateRepository.findOne({ where: { id } });
        if (!existing)
            throw new Error(`Certificate ${id} not found`);
        existing.metadata = data.metadata;
        return this.certificateRepository.save(existing);
    }
    async create(dto) {
        var _a, _b, _c;
        const commitmentHash = (_a = dto.metadata) === null || _a === void 0 ? void 0 : _a.commitmentHash;
        if (commitmentHash) {
            const existing = await this.certificateRepository
                .createQueryBuilder('c')
                .where("c.metadata->>'commitmentHash' = :hash", { hash: commitmentHash })
                .getOne();
            if (existing) {
                existing.metadata = { ...existing.metadata, ...dto.metadata };
                if (dto.asset_id)
                    existing.asset_id = dto.asset_id;
                return this.certificateRepository.save(existing);
            }
        }
        if (dto.asset_id) {
            const existingByAsset = await this.certificateRepository.findOne({
                where: { asset_id: dto.asset_id },
            });
            if (existingByAsset) {
                existingByAsset.metadata = { ...existingByAsset.metadata, ...dto.metadata };
                return this.certificateRepository.save(existingByAsset);
            }
        }
        const certificate = this.certificateRepository.create({
            asset_id: (_b = dto.asset_id) !== null && _b !== void 0 ? _b : null,
            metadata: (_c = dto.metadata) !== null && _c !== void 0 ? _c : {},
        });
        return this.certificateRepository.save(certificate);
    }
};
exports.CertificateService = CertificateService;
exports.CertificateService = CertificateService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(certificate_entity_1.Certificate)),
    __metadata("design:paramtypes", [typeorm_2.Repository])
], CertificateService);
