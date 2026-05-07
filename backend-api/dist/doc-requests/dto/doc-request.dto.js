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
exports.CreateDirectShareSessionDto = exports.AccessShareSessionDto = exports.RecordShareProofDto = exports.CreateShareSessionDto = exports.ShareSessionSelectionDto = exports.SubmitDocumentDto = exports.CreateInvitesDto = exports.AddItemsDto = exports.CreateTemplateDto = void 0;
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const swagger_1 = require("@nestjs/swagger");
class CreateTemplateDto {
}
exports.CreateTemplateDto = CreateTemplateDto;
__decorate([
    (0, swagger_1.ApiProperty)({ example: 'Engineering Onboarding 2024' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], CreateTemplateDto.prototype, "template_name", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({
        description: 'Raw job / policy / requirement text used later by the verifier.',
    }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateTemplateDto.prototype, "job_requirement_text", void 0);
class AddItemsDto {
}
exports.AddItemsDto = AddItemsDto;
__decorate([
    (0, swagger_1.ApiProperty)({
        type: [String],
        example: ['Government ID', 'Degree Certificate'],
    }),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayNotEmpty)(),
    (0, class_validator_1.IsString)({ each: true }),
    __metadata("design:type", Array)
], AddItemsDto.prototype, "required_docs", void 0);
class CreateInvitesDto {
}
exports.CreateInvitesDto = CreateInvitesDto;
__decorate([
    (0, swagger_1.ApiProperty)({
        type: [String],
        example: ['alice@example.com', 'bob@example.com'],
    }),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayNotEmpty)(),
    (0, class_validator_1.IsEmail)({}, { each: true }),
    __metadata("design:type", Array)
], CreateInvitesDto.prototype, "emails", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({
        description: 'Dynamic frontend URL embedded in the invite email.',
        example: 'https://app.example.com',
    }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUrl)(),
    __metadata("design:type", String)
], CreateInvitesDto.prototype, "appUrl", void 0);
class SubmitDocumentDto {
}
exports.SubmitDocumentDto = SubmitDocumentDto;
__decorate([
    (0, swagger_1.ApiProperty)({ format: 'uuid' }),
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], SubmitDocumentDto.prototype, "item_id", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ format: 'uuid' }),
    (0, class_validator_1.ValidateIf)((o) => !o.upload_note),
    (0, class_validator_1.IsNotEmpty)({ message: 'Provide asset_id or upload_note.' }),
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], SubmitDocumentDto.prototype, "asset_id", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.ValidateIf)((o) => !o.asset_id),
    (0, class_validator_1.IsNotEmpty)({ message: 'Provide asset_id or upload_note.' }),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], SubmitDocumentDto.prototype, "upload_note", void 0);
class ShareSessionSelectionDto {
}
exports.ShareSessionSelectionDto = ShareSessionSelectionDto;
__decorate([
    (0, swagger_1.ApiProperty)({ format: 'uuid' }),
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], ShareSessionSelectionDto.prototype, "item_id", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ format: 'uuid' }),
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], ShareSessionSelectionDto.prototype, "asset_id", void 0);
class CreateShareSessionDto {
}
exports.CreateShareSessionDto = CreateShareSessionDto;
__decorate([
    (0, swagger_1.ApiProperty)({ type: [ShareSessionSelectionDto] }),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayNotEmpty)(),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => ShareSessionSelectionDto),
    __metadata("design:type", Array)
], CreateShareSessionDto.prototype, "selections", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ default: 4320, minimum: 1 }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    __metadata("design:type", Number)
], CreateShareSessionDto.prototype, "expires_in_minutes", void 0);
class RecordShareProofDto {
}
exports.RecordShareProofDto = RecordShareProofDto;
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'SHA-256 commitment hash of the share.' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.IsHash)('sha256'),
    __metadata("design:type", String)
], RecordShareProofDto.prototype, "proof_commitment_hash", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'On-chain transaction hash.' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], RecordShareProofDto.prototype, "proof_tx_hash", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], RecordShareProofDto.prototype, "proof_certificate_id", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ example: 1 }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.IsPositive)(),
    __metadata("design:type", Number)
], RecordShareProofDto.prototype, "proof_chain_id", void 0);
class AccessShareSessionDto {
}
exports.AccessShareSessionDto = AccessShareSessionDto;
__decorate([
    (0, swagger_1.ApiProperty)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], AccessShareSessionDto.prototype, "access_key", void 0);
class CreateDirectShareSessionDto {
}
exports.CreateDirectShareSessionDto = CreateDirectShareSessionDto;
__decorate([
    (0, swagger_1.ApiProperty)({ type: [String], format: 'uuid' }),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayNotEmpty)(),
    (0, class_validator_1.IsUUID)('all', { each: true }),
    __metadata("design:type", Array)
], CreateDirectShareSessionDto.prototype, "asset_ids", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ default: 4320, minimum: 1 }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    __metadata("design:type", Number)
], CreateDirectShareSessionDto.prototype, "expires_in_minutes", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: [String] }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.IsEmail)({}, { each: true }),
    __metadata("design:type", Array)
], CreateDirectShareSessionDto.prototype, "recipient_emails", void 0);
