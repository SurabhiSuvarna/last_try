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
exports.DocumentRequestPublicController = exports.DocumentRequestController = void 0;
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const multer_1 = require("multer");
const jwt_auth_guard_1 = require("../auth/jwt-auth.guard");
const document_request_service_1 = require("./document-request.service");
const doc_request_dto_1 = require("./dto/doc-request.dto");
let DocumentRequestController = class DocumentRequestController {
    constructor(docRequestService) {
        this.docRequestService = docRequestService;
    }
    createTemplate(req, body) {
        return this.docRequestService.createTemplate(req.user.user_id, body);
    }
    listTemplates(req) {
        return this.docRequestService.listTemplates(req.user.user_id);
    }
    getTemplateDetail(req, templateId) {
        return this.docRequestService.getTemplateDetail(templateId, req.user.user_id);
    }
    analyzeInviteIntelligence(req, templateId, inviteId) {
        return this.docRequestService.analyzeInviteIntelligence(templateId, inviteId, req.user.user_id);
    }
    addItems(req, templateId, body) {
        return this.docRequestService.addItems(templateId, req.user.user_id, body);
    }
    createInvites(req, templateId, body) {
        const appUrl = req.headers.origin ? String(req.headers.origin) : undefined;
        return this.docRequestService.createInvites(templateId, req.user.user_id, { ...body, appUrl });
    }
    selfApply(req, templateId, resume) {
        if (!req.user.email)
            throw new common_1.BadRequestException('User email not found in token');
        return this.docRequestService.selfApply(templateId, req.user.user_id, req.user.email, resume);
    }
    listMyInvites(req) {
        if (!req.user.email)
            throw new common_1.BadRequestException('User email not found in token');
        return this.docRequestService.listMyInvites(req.user.email);
    }
    submitDocument(req, inviteId, body) {
        if (!req.user.email)
            throw new common_1.BadRequestException('User email not found in token');
        return this.docRequestService.submitDocument(inviteId, req.user.email, body);
    }
    listVerifiedAssetsForInvite(req, inviteId) {
        if (!req.user.email)
            throw new common_1.BadRequestException('User email not found in token');
        return this.docRequestService.listVerifiedAssetsForInvite({
            inviteId,
            userId: req.user.user_id,
            userEmail: req.user.email,
            walletAddress: req.user.wallet,
        });
    }
    listVerifiedAssetsForUserShare(req) {
        return this.docRequestService.listVerifiedAssetsForUserShare({
            userId: req.user.user_id,
            walletAddress: req.user.wallet,
        });
    }
    createDirectShareSession(req, body) {
        if (!req.user.email)
            throw new common_1.BadRequestException('User email not found in token');
        const appUrl = req.headers.origin ? String(req.headers.origin) : undefined;
        return this.docRequestService.createDirectShareSession({
            userId: req.user.user_id,
            userEmail: req.user.email,
            walletAddress: req.user.wallet,
            appUrl,
            dto: body,
        });
    }
    createShareSession(req, inviteId, body) {
        if (!req.user.email)
            throw new common_1.BadRequestException('User email not found in token');
        const appUrl = req.headers.origin ? String(req.headers.origin) : undefined;
        return this.docRequestService.createShareSession({
            inviteId,
            userId: req.user.user_id,
            userEmail: req.user.email,
            walletAddress: req.user.wallet,
            appUrl,
            dto: body,
        });
    }
    recordShareProof(req, sessionId, body) {
        if (!req.user.email)
            throw new common_1.BadRequestException('User email not found in token');
        return this.docRequestService.recordShareSessionProof({
            sessionId,
            userId: req.user.user_id,
            userEmail: req.user.email,
            dto: body,
        });
    }
};
exports.DocumentRequestController = DocumentRequestController;
__decorate([
    (0, common_1.Post)('templates'),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, doc_request_dto_1.CreateTemplateDto]),
    __metadata("design:returntype", void 0)
], DocumentRequestController.prototype, "createTemplate", null);
__decorate([
    (0, common_1.Get)('templates'),
    __param(0, (0, common_1.Request)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], DocumentRequestController.prototype, "listTemplates", null);
__decorate([
    (0, common_1.Get)('templates/:id'),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], DocumentRequestController.prototype, "getTemplateDetail", null);
__decorate([
    (0, common_1.Post)('templates/:templateId/invites/:inviteId/intelligence'),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('templateId')),
    __param(2, (0, common_1.Param)('inviteId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", void 0)
], DocumentRequestController.prototype, "analyzeInviteIntelligence", null);
__decorate([
    (0, common_1.Post)('templates/:id/items'),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, doc_request_dto_1.AddItemsDto]),
    __metadata("design:returntype", void 0)
], DocumentRequestController.prototype, "addItems", null);
__decorate([
    (0, common_1.Post)('templates/:id/invites'),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, doc_request_dto_1.CreateInvitesDto]),
    __metadata("design:returntype", void 0)
], DocumentRequestController.prototype, "createInvites", null);
__decorate([
    (0, common_1.Post)('templates/:id/self-apply'),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('resume', {
        storage: (0, multer_1.memoryStorage)(),
        limits: { fileSize: 10 * 1024 * 1024 },
    })),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.UploadedFile)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", void 0)
], DocumentRequestController.prototype, "selfApply", null);
__decorate([
    (0, common_1.Get)('invites/me'),
    __param(0, (0, common_1.Request)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], DocumentRequestController.prototype, "listMyInvites", null);
__decorate([
    (0, common_1.Post)('invites/:id/submit'),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, doc_request_dto_1.SubmitDocumentDto]),
    __metadata("design:returntype", void 0)
], DocumentRequestController.prototype, "submitDocument", null);
__decorate([
    (0, common_1.Get)('invites/:id/verified-assets'),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], DocumentRequestController.prototype, "listVerifiedAssetsForInvite", null);
__decorate([
    (0, common_1.Get)('user-share/assets'),
    __param(0, (0, common_1.Request)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], DocumentRequestController.prototype, "listVerifiedAssetsForUserShare", null);
__decorate([
    (0, common_1.Post)('user-share/sessions'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, doc_request_dto_1.CreateDirectShareSessionDto]),
    __metadata("design:returntype", void 0)
], DocumentRequestController.prototype, "createDirectShareSession", null);
__decorate([
    (0, common_1.Post)('invites/:id/share-session'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, doc_request_dto_1.CreateShareSessionDto]),
    __metadata("design:returntype", void 0)
], DocumentRequestController.prototype, "createShareSession", null);
__decorate([
    (0, common_1.Post)('share-sessions/:id/proof'),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, doc_request_dto_1.RecordShareProofDto]),
    __metadata("design:returntype", void 0)
], DocumentRequestController.prototype, "recordShareProof", null);
exports.DocumentRequestController = DocumentRequestController = __decorate([
    (0, common_1.Controller)('doc-requests'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __metadata("design:paramtypes", [document_request_service_1.DocumentRequestService])
], DocumentRequestController);
let DocumentRequestPublicController = class DocumentRequestPublicController {
    constructor(docRequestService) {
        this.docRequestService = docRequestService;
    }
    async previewInvite(token) {
        var _a, _b, _c, _d, _e;
        const invite = await this.docRequestService.getInviteByToken(token);
        if (!invite)
            throw new common_1.NotFoundException('Invalid invite token');
        const items = ((_b = (_a = invite.template) === null || _a === void 0 ? void 0 : _a.items) !== null && _b !== void 0 ? _b : []).filter((item) => !item.requested_for_invite_id || item.requested_for_invite_id === invite.invite_id);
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
                source: item.source,
                requested_requirement: item.requested_requirement,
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
