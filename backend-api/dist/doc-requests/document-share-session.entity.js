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
exports.DocumentShareSession = void 0;
const typeorm_1 = require("typeorm");
const document_request_invite_entity_1 = require("./document-request-invite.entity");
const document_share_session_item_entity_1 = require("./document-share-session-item.entity");
let DocumentShareSession = class DocumentShareSession {
};
exports.DocumentShareSession = DocumentShareSession;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid', { name: 'session_id' }),
    __metadata("design:type", String)
], DocumentShareSession.prototype, "session_id", void 0);
__decorate([
    (0, typeorm_1.Index)({ unique: true }),
    (0, typeorm_1.Column)({ type: 'varchar', length: 128, name: 'access_token' }),
    __metadata("design:type", String)
], DocumentShareSession.prototype, "access_token", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 255, name: 'access_key_hash' }),
    __metadata("design:type", String)
], DocumentShareSession.prototype, "access_key_hash", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'uuid', name: 'invite_id' }),
    __metadata("design:type", String)
], DocumentShareSession.prototype, "invite_id", void 0);
__decorate([
    (0, typeorm_1.Index)(),
    (0, typeorm_1.Column)({ type: 'uuid', name: 'template_id' }),
    __metadata("design:type", String)
], DocumentShareSession.prototype, "template_id", void 0);
__decorate([
    (0, typeorm_1.Index)(),
    (0, typeorm_1.Column)({ type: 'uuid', name: 'org_user_id' }),
    __metadata("design:type", String)
], DocumentShareSession.prototype, "org_user_id", void 0);
__decorate([
    (0, typeorm_1.Index)(),
    (0, typeorm_1.Column)({ type: 'uuid', name: 'shared_by_user_id' }),
    __metadata("design:type", String)
], DocumentShareSession.prototype, "shared_by_user_id", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 150, name: 'shared_by_email' }),
    __metadata("design:type", String)
], DocumentShareSession.prototype, "shared_by_email", void 0);
__decorate([
    (0, typeorm_1.Index)(),
    (0, typeorm_1.Column)({ type: 'timestamptz', name: 'access_expires_at' }),
    __metadata("design:type", Date)
], DocumentShareSession.prototype, "access_expires_at", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 30, name: 'status', default: 'ACTIVE' }),
    __metadata("design:type", String)
], DocumentShareSession.prototype, "status", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 66, name: 'proof_commitment_hash' }),
    __metadata("design:type", String)
], DocumentShareSession.prototype, "proof_commitment_hash", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 100, name: 'proof_certificate_id', nullable: true }),
    __metadata("design:type", Object)
], DocumentShareSession.prototype, "proof_certificate_id", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 66, name: 'proof_tx_hash', nullable: true }),
    __metadata("design:type", Object)
], DocumentShareSession.prototype, "proof_tx_hash", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'integer', name: 'proof_chain_id', nullable: true }),
    __metadata("design:type", Object)
], DocumentShareSession.prototype, "proof_chain_id", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'timestamptz', name: 'proof_recorded_at', nullable: true }),
    __metadata("design:type", Object)
], DocumentShareSession.prototype, "proof_recorded_at", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ type: 'timestamptz', name: 'created_at' }),
    __metadata("design:type", Date)
], DocumentShareSession.prototype, "created_at", void 0);
__decorate([
    (0, typeorm_1.UpdateDateColumn)({ type: 'timestamptz', name: 'updated_at' }),
    __metadata("design:type", Date)
], DocumentShareSession.prototype, "updated_at", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => document_request_invite_entity_1.DocumentRequestInvite, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'invite_id' }),
    __metadata("design:type", document_request_invite_entity_1.DocumentRequestInvite)
], DocumentShareSession.prototype, "invite", void 0);
__decorate([
    (0, typeorm_1.OneToMany)(() => document_share_session_item_entity_1.DocumentShareSessionItem, (item) => item.session, { cascade: true }),
    __metadata("design:type", Array)
], DocumentShareSession.prototype, "items", void 0);
exports.DocumentShareSession = DocumentShareSession = __decorate([
    (0, typeorm_1.Entity)({ name: 'document_share_sessions' })
], DocumentShareSession);
