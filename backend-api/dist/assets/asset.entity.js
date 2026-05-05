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
exports.Asset = void 0;
const typeorm_1 = require("typeorm");
let Asset = class Asset {
};
exports.Asset = Asset;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid', { name: 'asset_id' }),
    __metadata("design:type", String)
], Asset.prototype, "asset_id", void 0);
__decorate([
    (0, typeorm_1.Index)(),
    (0, typeorm_1.Column)({ type: 'varchar', length: 255, name: 'owner_id' }),
    __metadata("design:type", String)
], Asset.prototype, "owner_id", void 0);
__decorate([
    (0, typeorm_1.Column)({ length: 255, name: 'title' }),
    __metadata("design:type", String)
], Asset.prototype, "title", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 100, nullable: true, name: 'type' }),
    __metadata("design:type", Object)
], Asset.prototype, "type", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'text', name: 'encrypted_cid' }),
    __metadata("design:type", String)
], Asset.prototype, "encrypted_cid", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'text', nullable: true, name: 'content_hash' }),
    __metadata("design:type", Object)
], Asset.prototype, "content_hash", void 0);
__decorate([
    (0, typeorm_1.Index)(),
    (0, typeorm_1.Column)({ type: 'varchar', length: 100, nullable: true, name: 'certificate_id' }),
    __metadata("design:type", Object)
], Asset.prototype, "certificate_id", void 0);
__decorate([
    (0, typeorm_1.Index)(),
    (0, typeorm_1.Column)({ type: 'varchar', length: 255, nullable: true, name: 'assigned_nominee_id' }),
    __metadata("design:type", Object)
], Asset.prototype, "assigned_nominee_id", void 0);
__decorate([
    (0, typeorm_1.Index)(),
    (0, typeorm_1.Column)({ type: 'varchar', length: 255, nullable: true, name: 'recipient_email' }),
    __metadata("design:type", Object)
], Asset.prototype, "recipient_email", void 0);
__decorate([
    (0, typeorm_1.Index)({ unique: true }),
    (0, typeorm_1.Column)({ type: 'varchar', length: 255, nullable: true, name: 'share_token' }),
    __metadata("design:type", Object)
], Asset.prototype, "share_token", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ type: 'timestamptz', name: 'created_at' }),
    __metadata("design:type", Date)
], Asset.prototype, "created_at", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'text', nullable: true, name: 'wrapped_key' }),
    __metadata("design:type", Object)
], Asset.prototype, "wrapped_key", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', nullable: true }),
    __metadata("design:type", Object)
], Asset.prototype, "request_id", void 0);
exports.Asset = Asset = __decorate([
    (0, typeorm_1.Entity)({ name: 'assets' })
], Asset);
