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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DocumentRequestPublicController = void 0;
const common_1 = require("@nestjs/common");
const document_request_service_1 = require("./document-request.service");
const doc_request_dto_1 = require("./dto/doc-request.dto");
let DocumentRequestPublicController = class DocumentRequestPublicController {
    constructor(docRequestService) {
        this.docRequestService = docRequestService;
    }
    async previewInvite(token) {
        var _a, _b, _c, _d, _e;
        const invite = await this.docRequestService.getInviteByToken(token);
        if (!invite)
            throw new common_1.NotFoundException('Invalid invite token');
        const items = (_b = (_a = invite.template) === null || _a === void 0 ? void 0 : _a.items) !== null && _b !== void 0 ? _b : [];
        const submissions = (_c = invite.submissions) !== null && _c !== void 0 ? _c : [];
        const submittedItemIds = new Set(submissions.map((s) => s.item_id));
        return {
            invite_token: invite.invite_token,
            template_name: (_e = (_d = invite.template) === null || _d === void 0 ? void 0 : _d.template_name) !== null && _e !== void 0 ? _e : 'Document Request',
            status: invite.status,
            created_at: invite.created_at,
            fulfilled_at: invite.fulfilled_at,
            items: items.map((item) => ({
                item_id: item.item_id,
                doc_type: item.doc_type,
                submitted: submittedItemIds.has(item.item_id),
            })),
        };
    }
    async listPublicPostings() {
        return this.docRequestService.listPublicPostings();
    }
    async getTemplatePosting(templateId) {
        const data = await this.docRequestService.getTemplatePosting(templateId);
        if (!data)
            throw new common_1.NotFoundException('Posting not found');
        return data;
    }
    accessShareSession(req, token, body) {
        const appUrl = req.headers.origin ? String(req.headers.origin) : undefined;
        return this.docRequestService.accessShareSession(token, body.access_key, appUrl);
    }
};
exports.DocumentRequestPublicController = DocumentRequestPublicController;
__decorate([
    (0, common_1.Get)('invite/:token'),
    __param(0, (0, common_1.Param)('token')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], DocumentRequestPublicController.prototype, "previewInvite", null);
__decorate([
    (0, common_1.Get)('postings'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], DocumentRequestPublicController.prototype, "listPublicPostings", null);
__decorate([
    (0, common_1.Get)('posting/:templateId'),
    __param(0, (0, common_1.Param)('templateId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], DocumentRequestPublicController.prototype, "getTemplatePosting", null);
__decorate([
    (0, common_1.Post)('share-session/:token/access'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('token')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, doc_request_dto_1.AccessShareSessionDto]),
    __metadata("design:returntype", void 0)
], DocumentRequestPublicController.prototype, "accessShareSession", null);
exports.DocumentRequestPublicController = DocumentRequestPublicController = __decorate([
    (0, common_1.Controller)('doc-requests/public'),
    __metadata("design:paramtypes", [document_request_service_1.DocumentRequestService])
], DocumentRequestPublicController);
