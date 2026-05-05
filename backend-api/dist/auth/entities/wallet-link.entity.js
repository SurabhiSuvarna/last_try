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
exports.WalletLink = void 0;
const typeorm_1 = require("typeorm");
let WalletLink = class WalletLink {
};
exports.WalletLink = WalletLink;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid', { name: 'link_id' }),
    __metadata("design:type", String)
], WalletLink.prototype, "link_id", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'uuid', name: 'user_id' }),
    __metadata("design:type", String)
], WalletLink.prototype, "user_id", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 255, name: 'legacy_wallet_address' }),
    __metadata("design:type", String)
], WalletLink.prototype, "legacy_wallet_address", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 255, name: 'primary_wallet_address' }),
    __metadata("design:type", String)
], WalletLink.prototype, "primary_wallet_address", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'boolean', name: 'is_active', default: true }),
    __metadata("design:type", Boolean)
], WalletLink.prototype, "is_active", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'timestamptz', name: 'legacy_deprecated_at', nullable: true }),
    __metadata("design:type", Object)
], WalletLink.prototype, "legacy_deprecated_at", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ type: 'timestamptz', name: 'created_at' }),
    __metadata("design:type", Date)
], WalletLink.prototype, "created_at", void 0);
exports.WalletLink = WalletLink = __decorate([
    (0, typeorm_1.Entity)({ name: 'wallet_links' }),
    (0, typeorm_1.Index)(['user_id', 'is_active']),
    (0, typeorm_1.Index)(['primary_wallet_address', 'is_active'], { unique: true })
], WalletLink);
