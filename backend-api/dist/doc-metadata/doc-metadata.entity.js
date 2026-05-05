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
exports.DocMetadata = void 0;
const typeorm_1 = require("typeorm");
let DocMetadata = class DocMetadata {
};
exports.DocMetadata = DocMetadata;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    __metadata("design:type", String)
], DocMetadata.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Index)(),
    (0, typeorm_1.Column)({ name: 'document_id', unique: true }),
    __metadata("design:type", String)
], DocMetadata.prototype, "document_id", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'owner_email', nullable: true }),
    __metadata("design:type", String)
], DocMetadata.prototype, "owner_email", void 0);
__decorate([
    (0, typeorm_1.Column)({ nullable: true }),
    __metadata("design:type", String)
], DocMetadata.prototype, "title", void 0);
__decorate([
    (0, typeorm_1.Column)({ nullable: true }),
    __metadata("design:type", String)
], DocMetadata.prototype, "issuer", void 0);
__decorate([
    (0, typeorm_1.Column)({ nullable: true }),
    __metadata("design:type", String)
], DocMetadata.prototype, "date", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'text', nullable: true }),
    __metadata("design:type", String)
], DocMetadata.prototype, "description", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'jsonb', nullable: true, default: [] }),
    __metadata("design:type", Array)
], DocMetadata.prototype, "skills", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'extracted_text', type: 'text', nullable: true }),
    __metadata("design:type", String)
], DocMetadata.prototype, "extracted_text", void 0);
__decorate([
    (0, typeorm_1.Column)({
        name: 'confidence_score',
        type: 'float',
        nullable: true,
        default: 0,
    }),
    __metadata("design:type", Number)
], DocMetadata.prototype, "confidence_score", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ name: 'created_at' }),
    __metadata("design:type", Date)
], DocMetadata.prototype, "created_at", void 0);
__decorate([
    (0, typeorm_1.UpdateDateColumn)({ name: 'updated_at' }),
    __metadata("design:type", Date)
], DocMetadata.prototype, "updated_at", void 0);
exports.DocMetadata = DocMetadata = __decorate([
    (0, typeorm_1.Entity)('doc_metadata')
], DocMetadata);
