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
exports.DocumentRequestItem = void 0;
const typeorm_1 = require("typeorm");
const document_request_template_entity_1 = require("./document-request-template.entity");
const document_request_submission_entity_1 = require("./document-request-submission.entity");
let DocumentRequestItem = class DocumentRequestItem {
};
exports.DocumentRequestItem = DocumentRequestItem;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid', { name: 'item_id' }),
    __metadata("design:type", String)
], DocumentRequestItem.prototype, "item_id", void 0);
__decorate([
    (0, typeorm_1.Index)(),
    (0, typeorm_1.Column)({ type: 'uuid', name: 'template_id' }),
    __metadata("design:type", String)
], DocumentRequestItem.prototype, "template_id", void 0);
__decorate([
    (0, typeorm_1.Column)({ length: 255, name: 'doc_type' }),
    __metadata("design:type", String)
], DocumentRequestItem.prototype, "doc_type", void 0);
__decorate([
    (0, typeorm_1.Index)(),
    (0, typeorm_1.Column)({ type: 'uuid', name: 'requested_for_invite_id', nullable: true }),
    __metadata("design:type", Object)
], DocumentRequestItem.prototype, "requested_for_invite_id", void 0);
__decorate([
    (0, typeorm_1.Column)({ length: 40, name: 'source', default: 'TEMPLATE' }),
    __metadata("design:type", String)
], DocumentRequestItem.prototype, "source", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'text', name: 'requested_requirement', nullable: true }),
    __metadata("design:type", Object)
], DocumentRequestItem.prototype, "requested_requirement", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => document_request_template_entity_1.DocumentRequestTemplate, (t) => t.items, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'template_id' }),
    __metadata("design:type", document_request_template_entity_1.DocumentRequestTemplate)
], DocumentRequestItem.prototype, "template", void 0);
__decorate([
    (0, typeorm_1.OneToMany)(() => document_request_submission_entity_1.DocumentRequestSubmission, (s) => s.item),
    __metadata("design:type", Array)
], DocumentRequestItem.prototype, "submissions", void 0);
exports.DocumentRequestItem = DocumentRequestItem = __decorate([
    (0, typeorm_1.Entity)({ name: 'document_request_items' })
], DocumentRequestItem);
