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
exports.DocumentRequestSubmission = void 0;
const typeorm_1 = require("typeorm");
const document_request_invite_entity_1 = require("./document-request-invite.entity");
const document_request_item_entity_1 = require("./document-request-item.entity");
let DocumentRequestSubmission = class DocumentRequestSubmission {
};
exports.DocumentRequestSubmission = DocumentRequestSubmission;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid', { name: 'submission_id' }),
    __metadata("design:type", String)
], DocumentRequestSubmission.prototype, "submission_id", void 0);
__decorate([
    (0, typeorm_1.Index)(),
    (0, typeorm_1.Column)({ type: 'uuid', name: 'invite_id' }),
    __metadata("design:type", String)
], DocumentRequestSubmission.prototype, "invite_id", void 0);
__decorate([
    (0, typeorm_1.Index)(),
    (0, typeorm_1.Column)({ type: 'uuid', name: 'item_id' }),
    __metadata("design:type", String)
], DocumentRequestSubmission.prototype, "item_id", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'uuid', name: 'asset_id', nullable: true }),
    __metadata("design:type", Object)
], DocumentRequestSubmission.prototype, "asset_id", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'text', name: 'upload_note', nullable: true }),
    __metadata("design:type", Object)
], DocumentRequestSubmission.prototype, "upload_note", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ type: 'timestamptz', name: 'created_at' }),
    __metadata("design:type", Date)
], DocumentRequestSubmission.prototype, "created_at", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => document_request_invite_entity_1.DocumentRequestInvite, (inv) => inv.submissions, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'invite_id' }),
    __metadata("design:type", document_request_invite_entity_1.DocumentRequestInvite)
], DocumentRequestSubmission.prototype, "invite", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => document_request_item_entity_1.DocumentRequestItem, (item) => item.submissions, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'item_id' }),
    __metadata("design:type", document_request_item_entity_1.DocumentRequestItem)
], DocumentRequestSubmission.prototype, "item", void 0);
exports.DocumentRequestSubmission = DocumentRequestSubmission = __decorate([
    (0, typeorm_1.Entity)({ name: 'document_request_submissions' })
], DocumentRequestSubmission);
