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
exports.AuthChallenge = void 0;
const typeorm_1 = require("typeorm");
let AuthChallenge = class AuthChallenge {
};
exports.AuthChallenge = AuthChallenge;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid', { name: 'challenge_id' }),
    __metadata("design:type", String)
], AuthChallenge.prototype, "challenge_id", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 255, name: 'wallet_address' }),
    __metadata("design:type", String)
], AuthChallenge.prototype, "wallet_address", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 40, name: 'purpose' }),
    __metadata("design:type", String)
], AuthChallenge.prototype, "purpose", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 255, name: 'domain' }),
    __metadata("design:type", String)
], AuthChallenge.prototype, "domain", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'text', name: 'message' }),
    __metadata("design:type", String)
], AuthChallenge.prototype, "message", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 130, name: 'nonce' }),
    __metadata("design:type", String)
], AuthChallenge.prototype, "nonce", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'timestamptz', name: 'expires_at' }),
    __metadata("design:type", Date)
], AuthChallenge.prototype, "expires_at", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'timestamptz', name: 'used_at', nullable: true }),
    __metadata("design:type", Object)
], AuthChallenge.prototype, "used_at", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ type: 'timestamptz', name: 'created_at' }),
    __metadata("design:type", Date)
], AuthChallenge.prototype, "created_at", void 0);
exports.AuthChallenge = AuthChallenge = __decorate([
    (0, typeorm_1.Entity)({ name: 'auth_challenges' }),
    (0, typeorm_1.Index)(['wallet_address', 'purpose', 'created_at'])
], AuthChallenge);
