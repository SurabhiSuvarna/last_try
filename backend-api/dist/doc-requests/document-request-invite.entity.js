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
exports.DocumentRequestInvite = void 0;
const typeorm_1 = require("typeorm");
const document_request_template_entity_1 = require("./document-request-template.entity");
const document_request_submission_entity_1 = require("./document-request-submission.entity");
let DocumentRequestInvite = class DocumentRequestInvite {
};
exports.DocumentRequestInvite = DocumentRequestInvite;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid', { name: 'invite_id' }),
    __metadata("design:type", String)
], DocumentRequestInvite.prototype, "invite_id", void 0);
__decorate([
    (0, typeorm_1.Index)({ unique: true }),
    (0, typeorm_1.Column)({ type: 'uuid', name: 'invite_token', generated: 'uuid' }),
    __metadata("design:type", String)
], DocumentRequestInvite.prototype, "invite_token", void 0);
__decorate([
    (0, typeorm_1.Index)(),
    (0, typeorm_1.Column)({ type: 'uuid', name: 'template_id' }),
    __metadata("design:type", String)
], DocumentRequestInvite.prototype, "template_id", void 0);
__decorate([
    (0, typeorm_1.Index)(),
    (0, typeorm_1.Column)({ length: 150, name: 'email' }),
    __metadata("design:type", String)
], DocumentRequestInvite.prototype, "email", void 0);
__decorate([
    (0, typeorm_1.Column)({ length: 30, name: 'status', default: 'PENDING' }),
    __metadata("design:type", String)
], DocumentRequestInvite.prototype, "status", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ type: 'timestamptz', name: 'created_at' }),
    __metadata("design:type", Date)
], DocumentRequestInvite.prototype, "created_at", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'timestamptz', name: 'fulfilled_at', nullable: true }),
    __metadata("design:type", Object)
], DocumentRequestInvite.prototype, "fulfilled_at", void 0);
__decorate([
    (0, typeorm_1.Column)({ length: 30, name: 'intelligence_status', default: 'NOT_STARTED' }),
    __metadata("design:type", String)
], DocumentRequestInvite.prototype, "intelligence_status", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'jsonb', name: 'intelligence_report', nullable: true }),
    __metadata("design:type", Object)
], DocumentRequestInvite.prototype, "intelligence_report", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'text', name: 'intelligence_error', nullable: true }),
    __metadata("design:type", Object)
], DocumentRequestInvite.prototype, "intelligence_error", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'timestamptz', name: 'intelligence_generated_at', nullable: true }),
    __metadata("design:type", Object)
], DocumentRequestInvite.prototype, "intelligence_generated_at", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => document_request_template_entity_1.DocumentRequestTemplate, (t) => t.invites, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'template_id' }),
    __metadata("design:type", document_request_template_entity_1.DocumentRequestTemplate)
], DocumentRequestInvite.prototype, "template", void 0);
__decorate([
    (0, typeorm_1.OneToMany)(() => document_request_submission_entity_1.DocumentRequestSubmission, (s) => s.invite, { cascade: true }),
    __metadata("design:type", Array)
], DocumentRequestInvite.prototype, "submissions", void 0);
exports.DocumentRequestInvite = DocumentRequestInvite = __decorate([
    (0, typeorm_1.Entity)({ name: 'document_request_invites' })
], DocumentRequestInvite);
