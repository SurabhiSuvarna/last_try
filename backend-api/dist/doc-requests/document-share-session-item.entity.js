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
exports.DocumentShareSessionItem = void 0;
const typeorm_1 = require("typeorm");
const asset_entity_1 = require("../assets/asset.entity");
const document_request_item_entity_1 = require("./document-request-item.entity");
const document_share_session_entity_1 = require("./document-share-session.entity");
let DocumentShareSessionItem = class DocumentShareSessionItem {
};
exports.DocumentShareSessionItem = DocumentShareSessionItem;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid', { name: 'session_item_id' }),
    __metadata("design:type", String)
], DocumentShareSessionItem.prototype, "session_item_id", void 0);
__decorate([
    (0, typeorm_1.Index)(),
    (0, typeorm_1.Column)({ type: 'uuid', name: 'session_id' }),
    __metadata("design:type", String)
], DocumentShareSessionItem.prototype, "session_id", void 0);
__decorate([
    (0, typeorm_1.Index)(),
    (0, typeorm_1.Column)({ type: 'uuid', name: 'item_id' }),
    __metadata("design:type", String)
], DocumentShareSessionItem.prototype, "item_id", void 0);
__decorate([
    (0, typeorm_1.Index)(),
    (0, typeorm_1.Column)({ type: 'uuid', name: 'asset_id' }),
    __metadata("design:type", String)
], DocumentShareSessionItem.prototype, "asset_id", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 255, name: 'share_token' }),
    __metadata("design:type", String)
], DocumentShareSessionItem.prototype, "share_token", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ type: 'timestamptz', name: 'created_at' }),
    __metadata("design:type", Date)
], DocumentShareSessionItem.prototype, "created_at", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => document_share_session_entity_1.DocumentShareSession, (session) => session.items, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'session_id' }),
    __metadata("design:type", document_share_session_entity_1.DocumentShareSession)
], DocumentShareSessionItem.prototype, "session", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => document_request_item_entity_1.DocumentRequestItem, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'item_id' }),
    __metadata("design:type", document_request_item_entity_1.DocumentRequestItem)
], DocumentShareSessionItem.prototype, "item", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => asset_entity_1.Asset, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'asset_id' }),
    __metadata("design:type", asset_entity_1.Asset)
], DocumentShareSessionItem.prototype, "asset", void 0);
exports.DocumentShareSessionItem = DocumentShareSessionItem = __decorate([
    (0, typeorm_1.Entity)({ name: 'document_share_session_items' }),
    (0, typeorm_1.Index)(['session_id', 'item_id'], { unique: true })
], DocumentShareSessionItem);
