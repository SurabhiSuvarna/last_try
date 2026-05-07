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
exports.DocumentRequestTemplate = void 0;
const typeorm_1 = require("typeorm");
const user_entity_1 = require("../users/user.entity");
const document_request_item_entity_1 = require("./document-request-item.entity");
const document_request_invite_entity_1 = require("./document-request-invite.entity");
let DocumentRequestTemplate = class DocumentRequestTemplate {
};
exports.DocumentRequestTemplate = DocumentRequestTemplate;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid', { name: 'template_id' }),
    __metadata("design:type", String)
], DocumentRequestTemplate.prototype, "template_id", void 0);
__decorate([
    (0, typeorm_1.Index)(),
    (0, typeorm_1.Column)({ type: 'uuid', name: 'org_user_id' }),
    __metadata("design:type", String)
], DocumentRequestTemplate.prototype, "org_user_id", void 0);
__decorate([
    (0, typeorm_1.Column)({ length: 255, name: 'template_name' }),
    __metadata("design:type", String)
], DocumentRequestTemplate.prototype, "template_name", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'text', name: 'job_description', nullable: true }),
    __metadata("design:type", Object)
], DocumentRequestTemplate.prototype, "job_description", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'text', nullable: true, default: null }),
    __metadata("design:type", Object)
], DocumentRequestTemplate.prototype, "job_requirement_text", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ type: 'timestamptz', name: 'created_at' }),
    __metadata("design:type", Date)
], DocumentRequestTemplate.prototype, "created_at", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => user_entity_1.User, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'org_user_id' }),
    __metadata("design:type", user_entity_1.User)
], DocumentRequestTemplate.prototype, "org_user", void 0);
__decorate([
    (0, typeorm_1.OneToMany)(() => document_request_item_entity_1.DocumentRequestItem, (item) => item.template, { cascade: true }),
    __metadata("design:type", Array)
], DocumentRequestTemplate.prototype, "items", void 0);
__decorate([
    (0, typeorm_1.OneToMany)(() => document_request_invite_entity_1.DocumentRequestInvite, (invite) => invite.template, { cascade: true }),
    __metadata("design:type", Array)
], DocumentRequestTemplate.prototype, "invites", void 0);
exports.DocumentRequestTemplate = DocumentRequestTemplate = __decorate([
    (0, typeorm_1.Entity)({ name: 'document_request_templates' })
], DocumentRequestTemplate);
