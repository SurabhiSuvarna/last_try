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
exports.DocumentRequestService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const crypto_1 = require("crypto");
const document_request_template_entity_1 = require("./document-request-template.entity");
const document_request_item_entity_1 = require("./document-request-item.entity");
const document_request_invite_entity_1 = require("./document-request-invite.entity");
const document_request_submission_entity_1 = require("./document-request-submission.entity");
const email_service_1 = require("./email.service");
const asset_entity_1 = require("../assets/asset.entity");
const user_entity_1 = require("../users/user.entity");
const document_share_session_entity_1 = require("./document-share-session.entity");
const document_share_session_item_entity_1 = require("./document-share-session-item.entity");
const verification_agent_service_1 = require("../verification-agent/verification-agent.service");
const osint_intake_service_1 = require("./osint-intake.service");
let DocumentRequestService = class DocumentRequestService {
    constructor(templateRepo, itemRepo, inviteRepo, submissionRepo, shareSessionRepo, shareSessionItemRepo, assetRepo, userRepo, emailService, verificationAgentService, osintIntakeService) {
        this.templateRepo = templateRepo;
        this.itemRepo = itemRepo;
        this.inviteRepo = inviteRepo;
        this.submissionRepo = submissionRepo;
        this.shareSessionRepo = shareSessionRepo;
        this.shareSessionItemRepo = shareSessionItemRepo;
        this.assetRepo = assetRepo;
        this.userRepo = userRepo;
        this.emailService = emailService;
        this.verificationAgentService = verificationAgentService;
        this.osintIntakeService = osintIntakeService;
        this.defaultShareSessionMinutes = 72 * 60;
        this.maxShareSessionMinutes = 7 * 24 * 60;
        this.maxDirectShareAssets = 20;
        this.directShareSecret = process.env.DIRECT_SHARE_SECRET ||
            process.env.SHARE_CHALLENGE_SECRET ||
            process.env.JWT_SECRET ||
            'dev-direct-share-secret';
    }
    async createTemplate(orgUserId, dto) {
        var _a, _b;
        if (!((_a = dto.template_name) === null || _a === void 0 ? void 0 : _a.trim())) {
            throw new common_1.BadRequestException('template_name is required');
        }
        const template = await this.templateRepo.save(this.templateRepo.create({
            org_user_id: orgUserId,
            template_name: dto.template_name.trim(),
            job_requirement_text: ((_b = dto.job_requirement_text) === null || _b === void 0 ? void 0 : _b.trim()) || null,
        }));
        return {
            template_id: template.template_id,
            template_name: template.template_name,
            job_requirement_text: template.job_requirement_text,
        };
    }
    async addItems(templateId, orgUserId, dto) {
        var _a;
        const template = await this._assertOrgOwns(templateId, orgUserId);
        if (!((_a = dto.required_docs) === null || _a === void 0 ? void 0 : _a.length)) {
            throw new common_1.BadRequestException('required_docs must have at least one entry');
        }
        const items = await this.itemRepo.save(dto.required_docs.map((doc_type) => this.itemRepo.create({
            template_id: template.template_id,
            doc_type: doc_type.trim(),
            requested_for_invite_id: null,
            source: 'TEMPLATE',
            requested_requirement: null,
        })));
        return { items_added: items.length };
    }
    async createInvites(templateId, orgUserId, dto) {
        var _a;
        const template = await this._assertOrgOwns(templateId, orgUserId);
        if (!((_a = dto.emails) === null || _a === void 0 ? void 0 : _a.length)) {
            throw new common_1.BadRequestException('emails must have at least one entry');
        }
        const uniqueEmails = [
            ...new Set(dto.emails.map((e) => e.trim().toLowerCase()).filter(Boolean)),
        ];
        const invites = await this.inviteRepo.save(uniqueEmails.map((email) => this.inviteRepo.create({ template_id: template.template_id, email, status: 'PENDING' })));
        const items = await this.itemRepo.find({ where: { template_id: templateId } });
        const globalItems = this.getGlobalTemplateItems(items);
        const requiredDocs = globalItems.map((i) => i.doc_type);
        const emailResults = await Promise.allSettled(invites.map((inv) => this.emailService.sendInviteEmail({
            to: inv.email,
            templateName: template.template_name,
            requiredDocs,
            inviteToken: inv.invite_token,
            appUrl: dto.appUrl,
        })));
        const emailsSent = emailResults.filter((r) => r.status === 'fulfilled' && r.value).length;
        return { invites_sent: invites.length, emails_sent: emailsSent };
    }
    async listTemplates(orgUserId) {
        const templates = await this.templateRepo.find({
            where: { org_user_id: orgUserId },
            relations: ['items', 'invites'],
            order: { created_at: 'DESC' },
        });
        return templates.map((t) => ({
            template_id: t.template_id,
            template_name: t.template_name,
            job_requirement_text: t.job_requirement_text,
            created_at: t.created_at,
            required_docs: this.getGlobalTemplateItems(t.items).map((i) => i.doc_type),
            invites_total: t.invites.length,
            invites_pending: t.invites.filter((i) => i.status === 'PENDING').length,
            invites_partial: t.invites.filter((i) => i.status === 'PARTIALLY_FULFILLED').length,
            invites_fulfilled: t.invites.filter((i) => i.status === 'FULFILLED').length,
        }));
    }
    async getTemplateDetail(templateId, orgUserId) {
        var _a, _b;
        await this._assertOrgOwns(templateId, orgUserId);
        const template = await this.templateRepo.findOne({
            where: { template_id: templateId },
            relations: ['items', 'invites', 'invites.submissions'],
        });
        if (!template)
            throw new common_1.NotFoundException('Template not found');
        const items = (_a = template.items) !== null && _a !== void 0 ? _a : [];
        const globalItems = this.getGlobalTemplateItems(items);
        return {
            template_id: template.template_id,
            template_name: template.template_name,
            job_requirement_text: template.job_requirement_text,
            created_at: template.created_at,
            required_docs: globalItems.map((i) => ({ item_id: i.item_id, doc_type: i.doc_type })),
            invites: ((_b = template.invites) !== null && _b !== void 0 ? _b : []).map((inv) => {
                var _a, _b;
                const submissionsByItem = new Map(((_a = inv.submissions) !== null && _a !== void 0 ? _a : []).map((s) => [s.item_id, s]));
                const inviteItems = this.getItemsForInvite(items, inv.invite_id);
                return {
                    invite_id: inv.invite_id,
                    email: inv.email,
                    status: inv.status,
                    created_at: inv.created_at,
                    fulfilled_at: inv.fulfilled_at,
                    intelligence_status: (_b = inv.intelligence_status) !== null && _b !== void 0 ? _b : 'NOT_STARTED',
                    intelligence_generated_at: inv.intelligence_generated_at,
                    intelligence_error: inv.intelligence_error,
                    intelligence_report: inv.intelligence_report,
                    items: inviteItems.map((item) => {
                        var _a, _b;
                        const sub = submissionsByItem.get(item.item_id);
                        return {
                            item_id: item.item_id,
                            doc_type: item.doc_type,
                            source: item.source,
                            requested_requirement: item.requested_requirement,
                            submitted: !!sub,
                            asset_id: (_a = sub === null || sub === void 0 ? void 0 : sub.asset_id) !== null && _a !== void 0 ? _a : null,
                            upload_note: (_b = sub === null || sub === void 0 ? void 0 : sub.upload_note) !== null && _b !== void 0 ? _b : null,
                        };
                    }),
                };
            }),
        };
    }
    async listMyInvites(email) {
        const invites = await this.inviteRepo.find({
            where: { email: email.toLowerCase() },
            relations: ['template', 'template.items', 'submissions'],
            order: { created_at: 'DESC' },
        });
        return invites.map((inv) => {
            var _a, _b, _c, _d, _e, _f;
            const items = this.getItemsForInvite((_b = (_a = inv.template) === null || _a === void 0 ? void 0 : _a.items) !== null && _b !== void 0 ? _b : [], inv.invite_id);
            const submissionsByItem = new Map((_d = (_c = inv.submissions) === null || _c === void 0 ? void 0 : _c.map((s) => [s.item_id, s])) !== null && _d !== void 0 ? _d : []);
            return {
                invite_id: inv.invite_id,
                invite_token: inv.invite_token,
                template_id: inv.template_id,
                template_name: (_f = (_e = inv.template) === null || _e === void 0 ? void 0 : _e.template_name) !== null && _f !== void 0 ? _f : '',
                status: inv.status,
                created_at: inv.created_at,
                fulfilled_at: inv.fulfilled_at,
                items: items.map((item) => {
                    var _a, _b, _c;
                    const sub = submissionsByItem.get(item.item_id);
                    return {
                        item_id: item.item_id,
                        doc_type: item.doc_type,
                        source: item.source,
                        requested_requirement: item.requested_requirement,
                        submitted: !!sub,
                        submission_id: (_a = sub === null || sub === void 0 ? void 0 : sub.submission_id) !== null && _a !== void 0 ? _a : null,
                        asset_id: (_b = sub === null || sub === void 0 ? void 0 : sub.asset_id) !== null && _b !== void 0 ? _b : null,
                        upload_note: (_c = sub === null || sub === void 0 ? void 0 : sub.upload_note) !== null && _c !== void 0 ? _c : null,
                    };
                }),
            };
        });
    }
    async listVerifiedAssetsForUserShare(params) {
        const walletAddress = await this.resolveWalletAddress(params.userId, params.walletAddress);
        const assets = await this.assetRepo
            .createQueryBuilder('asset')
            .where('LOWER(asset.owner_id) = :walletAddress', { walletAddress: walletAddress.toLowerCase() })
            .orderBy('asset.created_at', 'DESC')
            .getMany();
        return assets
            .filter((asset) => this.isVerifiedAsset(asset))
            .map((asset) => ({
            asset_id: asset.asset_id,
            title: asset.title,
            type: asset.type,
            content_hash: asset.content_hash,
            created_at: asset.created_at.toISOString(),
            share_token: asset.share_token,
        }));
    }
    async createDirectShareSession(params) {
        var _a;
        const rawAssetIds = (_a = params.dto.asset_ids) !== null && _a !== void 0 ? _a : [];
        const normalizedAssetIds = [...new Set(rawAssetIds.map((assetId) => assetId.trim()).filter(Boolean))];
        if (!normalizedAssetIds.length) {
            throw new common_1.BadRequestException('asset_ids must contain at least one entry');
        }
        if (normalizedAssetIds.length > this.maxDirectShareAssets) {
            throw new common_1.BadRequestException(`You can share up to ${this.maxDirectShareAssets} documents per session`);
        }
        const walletAddress = await this.resolveWalletAddress(params.userId, params.walletAddress);
        const assets = await this.assetRepo.find({ where: { asset_id: (0, typeorm_2.In)(normalizedAssetIds) } });
        if (assets.length !== normalizedAssetIds.length) {
            throw new common_1.BadRequestException('One or more selected assets do not exist');
        }
        for (const asset of assets) {
            if (asset.owner_id.toLowerCase() !== walletAddress.toLowerCase()) {
                throw new common_1.ForbiddenException(`Asset does not belong to your wallet: ${asset.asset_id}`);
            }
            if (!this.isVerifiedAsset(asset)) {
                throw new common_1.BadRequestException(`Asset is not verified on-chain: ${asset.asset_id}`);
            }
        }
        const assetMap = new Map(assets.map((asset) => [asset.asset_id, asset]));
        const selectedAssets = normalizedAssetIds.map((assetId) => assetMap.get(assetId));
        for (const asset of selectedAssets) {
            await this.ensureAssetShareToken(asset);
        }
        const shareSessionMinutes = this.normalizeShareSessionMinutes(params.dto.expires_in_minutes);
        const now = new Date();
        const accessExpiresAt = new Date(now.getTime() + shareSessionMinutes * 60000);
        const accessKey = this.generateAccessKey();
        const accessKeyHash = this.hashAccessKey(accessKey);
        const baseAppUrl = this.resolveAppBaseUrl(params.appUrl);
        const payload = {
            version: 1,
            type: 'USER_DIRECT_SHARE',
            token_id: (0, crypto_1.randomBytes)(16).toString('hex'),
            shared_by_user_id: params.userId,
            shared_by_email: params.userEmail.toLowerCase(),
            created_at: now.toISOString(),
            expires_at: accessExpiresAt.toISOString(),
            access_key_hash: accessKeyHash,
            asset_ids: normalizedAssetIds,
        };
        const accessToken = this.createSignedDirectShareToken(payload);
        const accessLink = `${baseAppUrl}/shared-documents/${accessToken}`;
        const recipientEmails = this.normalizeRecipientEmails(params.dto.recipient_emails);
        let emailsSent = 0;
        if (recipientEmails.length) {
            const emailResults = await Promise.allSettled(recipientEmails.map((to) => this.emailService.sendDirectShareEmail({
                to,
                sharedByEmail: payload.shared_by_email,
                documentTitles: selectedAssets.map((asset) => asset.title),
                accessLink,
                accessKey,
                expiresAt: accessExpiresAt.toISOString(),
            })));
            emailsSent = emailResults.filter((result) => result.status === 'fulfilled' && result.value).length;
        }
        return {
            session_type: 'USER_DIRECT',
            session_id: payload.token_id,
            status: 'ACTIVE',
            created_at: payload.created_at,
            expires_at: payload.expires_at,
            access_link: accessLink,
            access_key: accessKey,
            recipients_total: recipientEmails.length,
            emails_sent: emailsSent,
            shared_documents: selectedAssets.map((asset) => ({
                asset_id: asset.asset_id,
                title: asset.title,
                type: asset.type,
                share_token: asset.share_token,
                share_link: `${baseAppUrl}/certificates/${asset.share_token}`,
            })),
        };
    }
    async submitDocument(inviteId, userEmail, dto) {
        var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k;
        if (!dto.asset_id && !dto.upload_note) {
            throw new common_1.BadRequestException('Provide either asset_id or upload_note');
        }
        const invite = await this.inviteRepo.findOne({
            where: { invite_id: inviteId },
            relations: ['template', 'template.items', 'submissions'],
        });
        if (!invite)
            throw new common_1.NotFoundException('Invite not found');
        if (invite.email !== userEmail.toLowerCase()) {
            throw new common_1.ForbiddenException('This invite does not belong to your account');
        }
        if (invite.status === 'FULFILLED') {
            throw new common_1.ConflictException('All documents already submitted');
        }
        const inviteItems = this.getItemsForInvite((_b = (_a = invite.template) === null || _a === void 0 ? void 0 : _a.items) !== null && _b !== void 0 ? _b : [], invite.invite_id);
        const item = inviteItems.find((i) => i.item_id === dto.item_id);
        if (!item)
            throw new common_1.BadRequestException('item_id does not belong to this invite');
        const submittedAsset = dto.asset_id ? await this.bindSubmittedAssetToInvite(dto.asset_id, invite) : null;
        const existing = (_c = invite.submissions) === null || _c === void 0 ? void 0 : _c.find((s) => s.item_id === dto.item_id);
        if (existing) {
            existing.asset_id = (_d = dto.asset_id) !== null && _d !== void 0 ? _d : null;
            existing.upload_note = (_e = dto.upload_note) !== null && _e !== void 0 ? _e : null;
            await this.submissionRepo.save(existing);
        }
        else {
            await this.submissionRepo.save(this.submissionRepo.create({
                invite_id: inviteId,
                item_id: dto.item_id,
                asset_id: (_f = dto.asset_id) !== null && _f !== void 0 ? _f : null,
                upload_note: (_g = dto.upload_note) !== null && _g !== void 0 ? _g : null,
            }));
        }
        const totalItems = inviteItems.length;
        const progress = await this.updateInviteProgress(inviteId, totalItems);
        if (progress.status === 'FULFILLED') {
            await this.queueInviteIntelligence(inviteId);
        }
        else if (submittedAsset) {
            void this.osintIntakeService.ingestCandidateFromSubmission({
                candidateEmail: invite.email,
                asset: submittedAsset,
                itemDocType: item.doc_type,
                jobDescription: ((_h = invite.template) === null || _h === void 0 ? void 0 : _h.job_requirement_text)
                    || ((_k = (_j = invite.template) === null || _j === void 0 ? void 0 : _j.items) !== null && _k !== void 0 ? _k : []).map((i) => i.doc_type).join('\n'),
            }).catch((err) => {
                console.warn(`[DocumentRequest] OSINT intake failed for ${invite.email}: ${(err === null || err === void 0 ? void 0 : err.message) || err}`);
            });
        }
        return {
            invite_id: invite.invite_id,
            status: progress.status,
            submitted_count: progress.submittedCount,
            total_items: progress.totalItems,
            intelligence_status: progress.status === 'FULFILLED' ? 'RUNNING' : 'NOT_STARTED',
        };
    }
    async analyzeInviteIntelligence(templateId, inviteId, orgUserId) {
        const template = await this._assertOrgOwns(templateId, orgUserId);
        await this.markInviteIntelligence(inviteId, 'RUNNING');
        return this.generateAndStoreInviteIntelligence(inviteId, template.template_id);
    }
    async listVerifiedAssetsForInvite(params) {
        var _a, _b;
        const invite = await this.inviteRepo.findOne({
            where: { invite_id: params.inviteId },
            relations: ['template', 'template.items'],
        });
        if (!invite)
            throw new common_1.NotFoundException('Invite not found');
        if (invite.email !== params.userEmail.toLowerCase()) {
            throw new common_1.ForbiddenException('This invite does not belong to your account');
        }
        if (!invite.template) {
            throw new common_1.NotFoundException('Invite template not found');
        }
        const walletAddress = await this.resolveWalletAddress(params.userId, params.walletAddress);
        const assets = await this.assetRepo
            .createQueryBuilder('asset')
            .where('LOWER(asset.owner_id) = :walletAddress', { walletAddress: walletAddress.toLowerCase() })
            .orderBy('asset.created_at', 'DESC')
            .getMany();
        const requiredDocs = this.getItemsForInvite((_b = (_a = invite.template) === null || _a === void 0 ? void 0 : _a.items) !== null && _b !== void 0 ? _b : [], invite.invite_id)
            .map((item) => item.doc_type.toLowerCase());
        return assets
            .filter((asset) => this.isVerifiedAsset(asset))
            .map((asset) => ({
            asset_id: asset.asset_id,
            title: asset.title,
            type: asset.type,
            content_hash: asset.content_hash,
            created_at: asset.created_at.toISOString(),
            share_token: asset.share_token,
            suggested: requiredDocs.some((docType) => asset.title.toLowerCase().includes(docType) || docType.includes(asset.title.toLowerCase())),
        }));
    }
    async bindSubmittedAssetToInvite(assetId, invite, loadedAsset) {
        const asset = loadedAsset !== null && loadedAsset !== void 0 ? loadedAsset : await this.assetRepo.findOne({ where: { asset_id: assetId } });
        if (!asset)
            throw new common_1.BadRequestException('Asset not found');
        const normalizedEmail = invite.email.trim().toLowerCase();
        let changed = false;
        if (!asset.recipient_email || asset.recipient_email.toLowerCase() !== normalizedEmail) {
            asset.recipient_email = normalizedEmail;
            changed = true;
        }
        if (!asset.request_id || asset.request_id !== invite.invite_id) {
            asset.request_id = invite.invite_id;
            changed = true;
        }
        return changed ? this.assetRepo.save(asset) : asset;
    }
    async resolveInviteOsint(invite, assetById, candidateName) {
        var _a, _b, _c, _d, _e, _f;
        const submissions = (_a = invite.submissions) !== null && _a !== void 0 ? _a : [];
        const resumeSubmission = (_b = submissions.find((submission) => {
            var _a, _b, _c, _d;
            const asset = submission.asset_id ? assetById.get(submission.asset_id) : null;
            const haystack = `${(_b = (_a = submission.item) === null || _a === void 0 ? void 0 : _a.doc_type) !== null && _b !== void 0 ? _b : ''} ${(_c = asset === null || asset === void 0 ? void 0 : asset.title) !== null && _c !== void 0 ? _c : ''} ${(_d = asset === null || asset === void 0 ? void 0 : asset.type) !== null && _d !== void 0 ? _d : ''}`.toLowerCase();
            return /\b(resume|résumé|cv|curriculum vitae)\b/.test(haystack);
        })) !== null && _b !== void 0 ? _b : submissions.find((submission) => !!submission.asset_id);
        const asset = (resumeSubmission === null || resumeSubmission === void 0 ? void 0 : resumeSubmission.asset_id) ? assetById.get(resumeSubmission.asset_id) : null;
        return this.osintIntakeService.ingestCandidateFromSubmission({
            candidateEmail: invite.email,
            candidateName,
            asset,
            itemDocType: (_c = resumeSubmission === null || resumeSubmission === void 0 ? void 0 : resumeSubmission.item) === null || _c === void 0 ? void 0 : _c.doc_type,
            jobDescription: ((_d = invite.template) === null || _d === void 0 ? void 0 : _d.job_requirement_text)
                || ((_f = (_e = invite.template) === null || _e === void 0 ? void 0 : _e.items) !== null && _f !== void 0 ? _f : []).map((i) => i.doc_type).join('\n'),
        });
    }
    async queueInviteIntelligence(inviteId) {
        await this.markInviteIntelligence(inviteId, 'RUNNING');
        void this.generateAndStoreInviteIntelligence(inviteId).catch((err) => {
            console.warn(`[DocumentRequest] intelligence failed for invite ${inviteId}: ${(err === null || err === void 0 ? void 0 : err.message) || err}`);
        });
    }
    async markInviteIntelligence(inviteId, status, error) {
        await this.inviteRepo.update(inviteId, {
            intelligence_status: status,
            intelligence_error: error !== null && error !== void 0 ? error : null,
            ...(status === 'RUNNING' ? { intelligence_generated_at: null } : {}),
        });
    }
    async generateAndStoreInviteIntelligence(inviteId, expectedTemplateId) {
        var _a, _b, _c, _d, _e, _f;
        try {
            const invite = await this.inviteRepo.findOne({
                where: expectedTemplateId
                    ? { invite_id: inviteId, template_id: expectedTemplateId }
                    : { invite_id: inviteId },
                relations: ['template', 'template.items', 'submissions', 'submissions.item'],
            });
            if (!invite)
                throw new common_1.NotFoundException('Invite not found');
            const assetIds = ((_a = invite.submissions) !== null && _a !== void 0 ? _a : [])
                .map((submission) => submission.asset_id)
                .filter((assetId) => !!assetId);
            const assets = assetIds.length ? await this.assetRepo.find({ where: { asset_id: (0, typeorm_2.In)(assetIds) } }) : [];
            const assetById = new Map(assets.map((asset) => [asset.asset_id, asset]));
            for (const submission of (_b = invite.submissions) !== null && _b !== void 0 ? _b : []) {
                const asset = submission.asset_id ? assetById.get(submission.asset_id) : null;
                if (asset) {
                    await this.bindSubmittedAssetToInvite(asset.asset_id, invite, asset);
                }
            }
            const globalTemplateItems = this.getGlobalTemplateItems((_d = (_c = invite.template) === null || _c === void 0 ? void 0 : _c.items) !== null && _d !== void 0 ? _d : []);
            const requirementsText = ((_f = (_e = invite.template) === null || _e === void 0 ? void 0 : _e.job_requirement_text) === null || _f === void 0 ? void 0 : _f.trim()) || globalTemplateItems
                .map((item) => item.doc_type)
                .filter(Boolean)
                .join('\n');
            const candidate = await this.userRepo.findOne({ where: { email: invite.email } });
            const [report, osint] = await Promise.all([
                this.verificationAgentService.analyzeAssets(invite.email, requirementsText, assets),
                this.resolveInviteOsint(invite, assetById, candidate === null || candidate === void 0 ? void 0 : candidate.full_name),
            ]);
            const aiDocumentRequest = await this.createAiFollowUpDocumentRequests(invite, report);
            const refreshedItemCount = await this.countItemsForInvite(invite.template_id, invite.invite_id);
            const progress = await this.updateInviteProgress(invite.invite_id, refreshedItemCount);
            const intelligence = {
                template_id: invite.template_id,
                invite_id: invite.invite_id,
                candidate_email: invite.email,
                invite_status: progress.status,
                verification_report: report,
                osint,
                ai_document_request: aiDocumentRequest,
            };
            await this.inviteRepo.update(invite.invite_id, {
                intelligence_status: 'READY',
                intelligence_report: intelligence,
                intelligence_error: null,
                intelligence_generated_at: new Date(),
            });
            return intelligence;
        }
        catch (err) {
            const message = (err === null || err === void 0 ? void 0 : err.message) || 'Could not generate document intelligence';
            await this.inviteRepo.update(inviteId, {
                intelligence_status: 'FAILED',
                intelligence_error: message,
                intelligence_generated_at: new Date(),
            });
            throw err;
        }
    }
    async createShareSession(params) {
        var _a, _b, _c, _d, _e, _f;
        const selections = (_a = params.dto.selections) !== null && _a !== void 0 ? _a : [];
        if (!selections.length) {
            throw new common_1.BadRequestException('At least one document selection is required');
        }
        const uniqueItemIds = new Set(selections.map((selection) => selection.item_id));
        if (uniqueItemIds.size !== selections.length) {
            throw new common_1.BadRequestException('Duplicate item_id in selections is not allowed');
        }
        const invite = await this.inviteRepo.findOne({
            where: { invite_id: params.inviteId },
            relations: ['template', 'template.items', 'submissions'],
        });
        if (!invite)
            throw new common_1.NotFoundException('Invite not found');
        if (invite.email !== params.userEmail.toLowerCase()) {
            throw new common_1.ForbiddenException('This invite does not belong to your account');
        }
        if (!invite.template) {
            throw new common_1.NotFoundException('Invite template not found');
        }
        const walletAddress = await this.resolveWalletAddress(params.userId, params.walletAddress);
        const templateItems = this.getItemsForInvite((_c = (_b = invite.template) === null || _b === void 0 ? void 0 : _b.items) !== null && _c !== void 0 ? _c : [], invite.invite_id);
        const itemMap = new Map(templateItems.map((item) => [item.item_id, item]));
        for (const selection of selections) {
            if (!itemMap.has(selection.item_id)) {
                throw new common_1.BadRequestException(`item_id does not belong to this invite: ${selection.item_id}`);
            }
        }
        const assetIds = selections.map((selection) => selection.asset_id);
        const assets = await this.assetRepo.find({ where: { asset_id: (0, typeorm_2.In)(assetIds) } });
        if (assets.length !== assetIds.length) {
            throw new common_1.BadRequestException('One or more selected assets do not exist');
        }
        const assetMap = new Map(assets.map((asset) => [asset.asset_id, asset]));
        for (const selection of selections) {
            const asset = assetMap.get(selection.asset_id);
            if (!asset) {
                throw new common_1.BadRequestException(`Asset not found: ${selection.asset_id}`);
            }
            if (asset.owner_id.toLowerCase() !== walletAddress.toLowerCase()) {
                throw new common_1.ForbiddenException(`Asset does not belong to your wallet: ${selection.asset_id}`);
            }
            if (!this.isVerifiedAsset(asset)) {
                throw new common_1.BadRequestException(`Asset is not verified on-chain: ${selection.asset_id}`);
            }
        }
        const shareSessionMinutes = this.normalizeShareSessionMinutes(params.dto.expires_in_minutes);
        const now = new Date();
        const accessExpiresAt = new Date(now.getTime() + shareSessionMinutes * 60000);
        const baseAppUrl = this.resolveAppBaseUrl(params.appUrl);
        const accessToken = (0, crypto_1.randomBytes)(32).toString('hex');
        const accessKey = this.generateAccessKey();
        const accessKeyHash = this.hashAccessKey(accessKey);
        const existingSubmissionsByItem = new Map(((_d = invite.submissions) !== null && _d !== void 0 ? _d : []).map((submission) => [submission.item_id, submission]));
        for (const selection of selections) {
            const existing = existingSubmissionsByItem.get(selection.item_id);
            if (existing) {
                existing.asset_id = selection.asset_id;
                existing.upload_note = null;
                await this.submissionRepo.save(existing);
                continue;
            }
            await this.submissionRepo.save(this.submissionRepo.create({
                invite_id: invite.invite_id,
                item_id: selection.item_id,
                asset_id: selection.asset_id,
                upload_note: null,
            }));
        }
        const shareItemPayload = [];
        for (const selection of selections) {
            const item = itemMap.get(selection.item_id);
            const asset = assetMap.get(selection.asset_id);
            const shareToken = await this.ensureAssetShareToken(asset);
            shareItemPayload.push({
                item_id: item.item_id,
                doc_type: item.doc_type,
                asset_id: asset.asset_id,
                title: asset.title,
                share_token: shareToken,
                content_hash: asset.content_hash,
            });
        }
        const proofCommitmentHash = this.buildShareProofCommitmentHash({
            invite_id: invite.invite_id,
            template_id: invite.template_id,
            org_user_id: (_f = (_e = invite.template) === null || _e === void 0 ? void 0 : _e.org_user_id) !== null && _f !== void 0 ? _f : '',
            shared_by_user_id: params.userId,
            shared_by_email: params.userEmail.toLowerCase(),
            created_at: now.toISOString(),
            expires_at: accessExpiresAt.toISOString(),
            items: shareItemPayload
                .map((item) => ({
                item_id: item.item_id,
                asset_id: item.asset_id,
                share_token: item.share_token,
                content_hash: item.content_hash,
            }))
                .sort((a, b) => a.item_id.localeCompare(b.item_id)),
        });
        const session = await this.shareSessionRepo.save(this.shareSessionRepo.create({
            invite_id: invite.invite_id,
            template_id: invite.template_id,
            org_user_id: invite.template.org_user_id,
            shared_by_user_id: params.userId,
            shared_by_email: params.userEmail.toLowerCase(),
            access_token: accessToken,
            access_key_hash: accessKeyHash,
            access_expires_at: accessExpiresAt,
            status: 'ACTIVE',
            proof_commitment_hash: proofCommitmentHash,
            proof_certificate_id: null,
            proof_tx_hash: null,
            proof_chain_id: null,
            proof_recorded_at: null,
        }));
        await this.shareSessionItemRepo.save(shareItemPayload.map((entry) => this.shareSessionItemRepo.create({
            session_id: session.session_id,
            item_id: entry.item_id,
            asset_id: entry.asset_id,
            share_token: entry.share_token,
        })));
        const progress = await this.updateInviteProgress(invite.invite_id, templateItems.length);
        if (progress.status === 'FULFILLED') {
            await this.queueInviteIntelligence(invite.invite_id);
        }
        return {
            session_id: session.session_id,
            invite_id: invite.invite_id,
            status: session.status,
            created_at: session.created_at,
            expires_at: session.access_expires_at,
            access_link: `${baseAppUrl}/shared-documents/${session.access_token}`,
            access_key: accessKey,
            proof_commitment_hash: session.proof_commitment_hash,
            proof_recorded: !!session.proof_recorded_at,
            invite_progress: {
                status: progress.status,
                submitted_count: progress.submittedCount,
                total_items: progress.totalItems,
            },
            shared_documents: shareItemPayload.map((entry) => ({
                item_id: entry.item_id,
                doc_type: entry.doc_type,
                asset_id: entry.asset_id,
                title: entry.title,
                share_token: entry.share_token,
                share_link: `${baseAppUrl}/certificates/${entry.share_token}`,
            })),
        };
    }
    async recordShareSessionProof(params) {
        var _a, _b;
        if (!/^0x[a-fA-F0-9]{64}$/.test(params.dto.proof_commitment_hash)) {
            throw new common_1.BadRequestException('proof_commitment_hash must be a 32-byte hex string');
        }
        if (!/^0x[a-fA-F0-9]{64}$/.test(params.dto.proof_tx_hash)) {
            throw new common_1.BadRequestException('proof_tx_hash must be a 32-byte hex string');
        }
        if (params.dto.proof_chain_id !== undefined &&
            (!Number.isInteger(params.dto.proof_chain_id) || params.dto.proof_chain_id <= 0)) {
            throw new common_1.BadRequestException('proof_chain_id must be a positive integer when provided');
        }
        const session = await this.shareSessionRepo.findOne({ where: { session_id: params.sessionId } });
        if (!session) {
            throw new common_1.NotFoundException('Share session not found');
        }
        if (session.shared_by_user_id !== params.userId || session.shared_by_email !== params.userEmail.toLowerCase()) {
            throw new common_1.ForbiddenException('You are not allowed to modify this share session');
        }
        if (session.proof_commitment_hash.toLowerCase() !== params.dto.proof_commitment_hash.toLowerCase()) {
            throw new common_1.BadRequestException('proof_commitment_hash does not match this share session');
        }
        session.proof_tx_hash = params.dto.proof_tx_hash;
        session.proof_certificate_id = ((_a = params.dto.proof_certificate_id) === null || _a === void 0 ? void 0 : _a.trim()) || null;
        session.proof_chain_id = (_b = params.dto.proof_chain_id) !== null && _b !== void 0 ? _b : null;
        session.proof_recorded_at = new Date();
        session.status = 'COMPLETED';
        await this.shareSessionRepo.save(session);
        return {
            session_id: session.session_id,
            proof_commitment_hash: session.proof_commitment_hash,
            proof_tx_hash: session.proof_tx_hash,
            proof_certificate_id: session.proof_certificate_id,
            proof_chain_id: session.proof_chain_id,
            proof_recorded_at: session.proof_recorded_at,
            status: session.status,
        };
    }
    async accessShareSession(accessToken, accessKey, appUrl) {
        var _a, _b, _c, _d;
        if (!(accessKey === null || accessKey === void 0 ? void 0 : accessKey.trim())) {
            throw new common_1.BadRequestException('access_key is required');
        }
        const session = await this.shareSessionRepo.findOne({
            where: { access_token: accessToken },
            relations: ['items', 'items.item', 'invite', 'invite.template'],
        });
        if (!session) {
            return this.accessDirectShareSession(accessToken, accessKey, appUrl);
        }
        if (session.status === 'REVOKED') {
            throw new common_1.ForbiddenException('Share session has been revoked');
        }
        const now = Date.now();
        const expired = now > session.access_expires_at.getTime();
        if (expired) {
            if (session.status !== 'EXPIRED') {
                await this.shareSessionRepo.update(session.session_id, { status: 'EXPIRED' });
            }
            throw new common_1.ForbiddenException('Share session has expired');
        }
        if (!this.compareAccessKey(accessKey.trim(), session.access_key_hash)) {
            throw new common_1.UnauthorizedException('Invalid access key');
        }
        const baseAppUrl = this.resolveAppBaseUrl(appUrl);
        return {
            session_id: session.session_id,
            invite_id: session.invite_id,
            template_name: (_c = (_b = (_a = session.invite) === null || _a === void 0 ? void 0 : _a.template) === null || _b === void 0 ? void 0 : _b.template_name) !== null && _c !== void 0 ? _c : 'Document Share Session',
            shared_by_email: session.shared_by_email,
            created_at: session.created_at,
            expires_at: session.access_expires_at,
            proof: {
                commitment_hash: session.proof_commitment_hash,
                tx_hash: session.proof_tx_hash,
                certificate_id: session.proof_certificate_id,
                chain_id: session.proof_chain_id,
                recorded_at: session.proof_recorded_at,
            },
            documents: ((_d = session.items) !== null && _d !== void 0 ? _d : []).map((entry) => {
                var _a, _b;
                return ({
                    item_id: entry.item_id,
                    doc_type: (_b = (_a = entry.item) === null || _a === void 0 ? void 0 : _a.doc_type) !== null && _b !== void 0 ? _b : 'Document',
                    asset_id: entry.asset_id,
                    share_token: entry.share_token,
                    share_link: `${baseAppUrl}/certificates/${entry.share_token}`,
                });
            }),
        };
    }
    async getInviteByToken(token) {
        const invite = await this.inviteRepo.findOne({
            where: { invite_token: token },
            relations: ['template', 'template.items', 'submissions'],
        });
        if (!invite)
            throw new common_1.NotFoundException('Invalid invite token');
        return invite;
    }
    async listPublicPostings() {
        const templates = await this.templateRepo
            .createQueryBuilder('template')
            .innerJoinAndSelect('template.items', 'item')
            .leftJoinAndSelect('template.org_user', 'org_user')
            .where('item.requested_for_invite_id IS NULL')
            .orderBy('template.created_at', 'DESC')
            .take(100)
            .getMany();
        return templates.map((template) => {
            var _a, _b, _c, _d;
            return ({
                template_id: template.template_id,
                template_name: template.template_name,
                job_requirement_text: (_a = template.job_requirement_text) !== null && _a !== void 0 ? _a : null,
                organization_name: (_c = (_b = template.org_user) === null || _b === void 0 ? void 0 : _b.full_name) !== null && _c !== void 0 ? _c : 'Certisure organization',
                created_at: template.created_at,
                required_docs: this.getGlobalTemplateItems((_d = template.items) !== null && _d !== void 0 ? _d : []).map((item) => ({
                    item_id: item.item_id,
                    doc_type: item.doc_type,
                })),
            });
        });
    }
    async getTemplatePosting(templateId) {
        var _a, _b, _c, _d;
        const template = await this.templateRepo.findOne({
            where: { template_id: templateId },
            relations: ['items', 'org_user'],
        });
        if (!template)
            throw new common_1.NotFoundException('Posting not found');
        return {
            template_id: template.template_id,
            template_name: template.template_name,
            job_requirement_text: (_a = template.job_requirement_text) !== null && _a !== void 0 ? _a : null,
            organization_name: (_c = (_b = template.org_user) === null || _b === void 0 ? void 0 : _b.full_name) !== null && _c !== void 0 ? _c : 'Certisure organization',
            created_at: template.created_at,
            required_docs: this.getGlobalTemplateItems((_d = template.items) !== null && _d !== void 0 ? _d : []).map((item) => ({
                item_id: item.item_id,
                doc_type: item.doc_type,
            })),
        };
    }
    async selfApply(templateId, userId, userEmail, resume) {
        var _a, _b, _c, _d;
        const template = await this.templateRepo.findOne({
            where: { template_id: templateId },
            relations: ['items'],
        });
        if (!template)
            throw new common_1.NotFoundException('Posting not found');
        if (!this.getGlobalTemplateItems((_a = template.items) !== null && _a !== void 0 ? _a : []).length) {
            throw new common_1.BadRequestException('This posting has no required documents yet');
        }
        const normalizedEmail = userEmail.trim().toLowerCase();
        const existing = await this.inviteRepo.findOne({
            where: { template_id: templateId, email: normalizedEmail },
        });
        if (existing) {
            let verification = undefined;
            try {
                const applicant = await this.userRepo.findOne({ where: { user_id: userId } });
                const osintResult = await this.osintIntakeService.ingestCandidateFromSubmission({
                    candidateEmail: normalizedEmail,
                    candidateName: applicant === null || applicant === void 0 ? void 0 : applicant.full_name,
                    jobDescription: template.job_requirement_text || template.template_name,
                    resume,
                });
                if (osintResult === null || osintResult === void 0 ? void 0 : osintResult.verification) {
                    verification = osintResult.verification;
                }
                else if ((osintResult === null || osintResult === void 0 ? void 0 : osintResult.result) && ((_b = osintResult.result) === null || _b === void 0 ? void 0 : _b.verification)) {
                    verification = osintResult.result.verification;
                }
            }
            catch (err) {
                console.warn(`[DocumentRequest] OSINT re-run failed: ${err === null || err === void 0 ? void 0 : err.message}`);
            }
            return {
                invite_id: existing.invite_id,
                invite_token: existing.invite_token,
                already_applied: true,
                ...(verification ? { verification } : {}),
            };
        }
        const invite = await this.inviteRepo.save(this.inviteRepo.create({
            template_id: templateId,
            email: normalizedEmail,
            status: 'PENDING',
        }));
        const applicant = await this.userRepo.findOne({ where: { user_id: userId } });
        let verification = undefined;
        try {
            const osintResult = await this.osintIntakeService.ingestCandidateFromSubmission({
                candidateEmail: normalizedEmail,
                candidateName: applicant === null || applicant === void 0 ? void 0 : applicant.full_name,
                jobDescription: template.job_requirement_text
                    || this.getGlobalTemplateItems((_c = template.items) !== null && _c !== void 0 ? _c : []).map((i) => i.doc_type).join('\n'),
                resume,
            });
            if (osintResult === null || osintResult === void 0 ? void 0 : osintResult.verification) {
                verification = osintResult.verification;
            }
            else if ((osintResult === null || osintResult === void 0 ? void 0 : osintResult.result) && ((_d = osintResult.result) === null || _d === void 0 ? void 0 : _d.verification)) {
                verification = osintResult.result.verification;
            }
        }
        catch (err) {
            console.warn(`[DocumentRequest] OSINT intake failed for ${normalizedEmail}: ${(err === null || err === void 0 ? void 0 : err.message) || err}`);
        }
        return {
            invite_id: invite.invite_id,
            invite_token: invite.invite_token,
            already_applied: false,
            ...(verification ? { verification } : {}),
        };
    }
    getGlobalTemplateItems(items) {
        return (items !== null && items !== void 0 ? items : []).filter((item) => !item.requested_for_invite_id);
    }
    getItemsForInvite(items, inviteId) {
        return (items !== null && items !== void 0 ? items : []).filter((item) => !item.requested_for_invite_id || item.requested_for_invite_id === inviteId);
    }
    async countItemsForInvite(templateId, inviteId) {
        return this.itemRepo
            .createQueryBuilder('item')
            .where('item.template_id = :templateId', { templateId })
            .andWhere('(item.requested_for_invite_id IS NULL OR item.requested_for_invite_id = :inviteId)', { inviteId })
            .getCount();
    }
    async createAiFollowUpDocumentRequests(invite, report) {
        var _a, _b, _c;
        const unmet = ((_a = report.requirements) !== null && _a !== void 0 ? _a : [])
            .filter((result) => result.status !== 'FULFILLED')
            .slice(0, 8);
        if (!unmet.length) {
            return { status: 'NONE', requested_docs: [], emails_sent: 0 };
        }
        const existing = await this.itemRepo.find({
            where: {
                template_id: invite.template_id,
                requested_for_invite_id: invite.invite_id,
            },
        });
        const existingRequirementKeys = new Set(existing
            .map((item) => { var _a; return (_a = item.requested_requirement) === null || _a === void 0 ? void 0 : _a.trim().toLowerCase(); })
            .filter((value) => !!value));
        const newItems = unmet
            .filter((result) => !existingRequirementKeys.has(result.requirement.trim().toLowerCase()))
            .map((result) => this.itemRepo.create({
            template_id: invite.template_id,
            requested_for_invite_id: invite.invite_id,
            source: 'AI_FOLLOW_UP',
            requested_requirement: result.requirement,
            doc_type: this.buildFollowUpDocType(result.requirement),
        }));
        const savedItems = newItems.length ? await this.itemRepo.save(newItems) : [];
        const requestedItems = [...existing, ...savedItems].filter((item) => item.requested_requirement);
        if (!savedItems.length) {
            return {
                status: 'ALREADY_REQUESTED',
                requested_docs: requestedItems.map((item) => ({
                    item_id: item.item_id,
                    doc_type: item.doc_type,
                    requirement: item.requested_requirement,
                })),
                emails_sent: 0,
            };
        }
        const emailSent = await this.emailService.sendInviteEmail({
            to: invite.email,
            templateName: `${(_c = (_b = invite.template) === null || _b === void 0 ? void 0 : _b.template_name) !== null && _c !== void 0 ? _c : 'Application'} - additional evidence needed`,
            requiredDocs: savedItems.map((item) => item.doc_type),
            inviteToken: invite.invite_token,
        });
        return {
            status: emailSent ? 'REQUESTED' : 'EMAIL_FAILED',
            requested_docs: savedItems.map((item) => ({
                item_id: item.item_id,
                doc_type: item.doc_type,
                requirement: item.requested_requirement,
            })),
            emails_sent: emailSent ? 1 : 0,
            reason: report.escalation_reason,
        };
    }
    buildFollowUpDocType(requirement) {
        const normalized = requirement.replace(/\s+/g, ' ').trim();
        const lower = normalized.toLowerCase();
        let prefix = 'Supporting evidence';
        if (/degree|education|university|college|transcript|diploma/.test(lower)) {
            prefix = 'Education proof';
        }
        else if (/experience|worked|employment|employer|company|role|job/.test(lower)) {
            prefix = 'Employment proof';
        }
        else if (/certification|certificate|license|licence/.test(lower)) {
            prefix = 'Certification proof';
        }
        else if (/identity|id|background/.test(lower)) {
            prefix = 'Identity/background proof';
        }
        const suffix = normalized.length > 140 ? `${normalized.slice(0, 137)}...` : normalized;
        return `${prefix}: ${suffix}`;
    }
    async _assertOrgOwns(templateId, orgUserId) {
        const t = await this.templateRepo.findOne({ where: { template_id: templateId } });
        if (!t)
            throw new common_1.NotFoundException('Template not found');
        if (t.org_user_id !== orgUserId) {
            throw new common_1.ForbiddenException('You do not own this template');
        }
        return t;
    }
    async accessDirectShareSession(accessToken, accessKey, appUrl) {
        const payload = this.verifyDirectShareToken(accessToken);
        const nowMs = Date.now();
        const expiresAtMs = new Date(payload.expires_at).getTime();
        if (Number.isNaN(expiresAtMs) || nowMs > expiresAtMs) {
            throw new common_1.ForbiddenException('Share session has expired');
        }
        if (!this.compareAccessKey(accessKey.trim(), payload.access_key_hash)) {
            throw new common_1.UnauthorizedException('Invalid access key');
        }
        const assets = await this.assetRepo.find({ where: { asset_id: (0, typeorm_2.In)(payload.asset_ids) } });
        if (assets.length !== payload.asset_ids.length) {
            throw new common_1.NotFoundException('One or more shared documents are no longer available');
        }
        const assetMap = new Map(assets.map((asset) => [asset.asset_id, asset]));
        const orderedAssets = payload.asset_ids.map((assetId) => assetMap.get(assetId));
        const baseAppUrl = this.resolveAppBaseUrl(appUrl);
        return {
            session_id: payload.token_id,
            invite_id: payload.token_id,
            template_name: 'Direct Document Share',
            shared_by_email: payload.shared_by_email,
            created_at: payload.created_at,
            expires_at: payload.expires_at,
            proof: {
                commitment_hash: null,
                tx_hash: null,
                certificate_id: null,
                chain_id: null,
                recorded_at: null,
            },
            documents: orderedAssets.map((asset) => {
                if (!asset.share_token) {
                    throw new common_1.NotFoundException('A shared document link is no longer available');
                }
                return {
                    item_id: asset.asset_id,
                    doc_type: asset.type || 'Document',
                    asset_id: asset.asset_id,
                    share_token: asset.share_token,
                    share_link: `${baseAppUrl}/certificates/${asset.share_token}`,
                };
            }),
        };
    }
    createSignedDirectShareToken(payload) {
        const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
        const signature = (0, crypto_1.createHmac)('sha256', this.directShareSecret)
            .update(encodedPayload)
            .digest('base64url');
        return `${encodedPayload}.${signature}`;
    }
    verifyDirectShareToken(token) {
        const [encodedPayload, signature] = token.split('.');
        if (!encodedPayload || !signature) {
            throw new common_1.NotFoundException('Share session not found');
        }
        const expectedSignature = (0, crypto_1.createHmac)('sha256', this.directShareSecret)
            .update(encodedPayload)
            .digest('base64url');
        const expectedBuffer = Buffer.from(expectedSignature, 'utf8');
        const signatureBuffer = Buffer.from(signature, 'utf8');
        if (expectedBuffer.length !== signatureBuffer.length ||
            !(0, crypto_1.timingSafeEqual)(expectedBuffer, signatureBuffer)) {
            throw new common_1.NotFoundException('Share session not found');
        }
        let parsed;
        try {
            parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
        }
        catch {
            throw new common_1.NotFoundException('Share session not found');
        }
        if (!parsed || typeof parsed !== 'object') {
            throw new common_1.NotFoundException('Share session not found');
        }
        const payload = parsed;
        const hasInvalidShape = payload.version !== 1 ||
            payload.type !== 'USER_DIRECT_SHARE' ||
            typeof payload.token_id !== 'string' ||
            typeof payload.shared_by_user_id !== 'string' ||
            typeof payload.shared_by_email !== 'string' ||
            typeof payload.created_at !== 'string' ||
            typeof payload.expires_at !== 'string' ||
            typeof payload.access_key_hash !== 'string' ||
            !Array.isArray(payload.asset_ids) ||
            payload.asset_ids.some((assetId) => typeof assetId !== 'string');
        if (hasInvalidShape) {
            throw new common_1.NotFoundException('Share session not found');
        }
        return payload;
    }
    normalizeRecipientEmails(recipientEmails) {
        if (!(recipientEmails === null || recipientEmails === void 0 ? void 0 : recipientEmails.length)) {
            return [];
        }
        const deduped = [...new Set(recipientEmails.map((email) => email.trim().toLowerCase()).filter(Boolean))];
        const invalid = deduped.find((email) => !this.isValidEmail(email));
        if (invalid) {
            throw new common_1.BadRequestException(`Invalid recipient email: ${invalid}`);
        }
        return deduped;
    }
    isValidEmail(value) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    }
    async resolveWalletAddress(userId, walletAddressFromJwt) {
        var _a;
        const fromJwt = walletAddressFromJwt === null || walletAddressFromJwt === void 0 ? void 0 : walletAddressFromJwt.trim();
        if (fromJwt) {
            return fromJwt.toLowerCase();
        }
        const user = await this.userRepo.findOne({ where: { user_id: userId } });
        const walletAddress = (_a = user === null || user === void 0 ? void 0 : user.wallet_address) === null || _a === void 0 ? void 0 : _a.trim();
        if (!walletAddress) {
            throw new common_1.BadRequestException('Wallet address is required to share verified documents');
        }
        return walletAddress.toLowerCase();
    }
    isVerifiedAsset(asset) {
        return !!asset.content_hash && /^0x[a-fA-F0-9]{64}$/.test(asset.content_hash);
    }
    normalizeShareSessionMinutes(value) {
        if (value === undefined || value === null) {
            return this.defaultShareSessionMinutes;
        }
        if (!Number.isInteger(value) || value <= 0) {
            throw new common_1.BadRequestException('expires_in_minutes must be a positive integer');
        }
        return Math.min(value, this.maxShareSessionMinutes);
    }
    resolveAppBaseUrl(appUrl) {
        var _a, _b;
        const configuredFrontend = (_a = process.env.FRONTEND_URL) === null || _a === void 0 ? void 0 : _a.trim();
        const fallback = ((_b = process.env.APP_URL) === null || _b === void 0 ? void 0 : _b.trim()) || 'http://localhost:5173';
        const candidate = appUrl === null || appUrl === void 0 ? void 0 : appUrl.trim();
        return (configuredFrontend || candidate || fallback).replace(/\/+$/, '');
    }
    generateAccessKey() {
        return (0, crypto_1.randomBytes)(18).toString('base64url');
    }
    hashAccessKey(accessKey) {
        return (0, crypto_1.createHash)('sha256').update(accessKey).digest('hex');
    }
    compareAccessKey(providedAccessKey, storedHash) {
        const providedHash = this.hashAccessKey(providedAccessKey);
        const providedBuffer = Buffer.from(providedHash, 'utf8');
        const storedBuffer = Buffer.from(storedHash, 'utf8');
        if (providedBuffer.length !== storedBuffer.length) {
            return false;
        }
        return (0, crypto_1.timingSafeEqual)(providedBuffer, storedBuffer);
    }
    buildShareProofCommitmentHash(payload) {
        return `0x${(0, crypto_1.createHash)('sha256').update(JSON.stringify(payload)).digest('hex')}`;
    }
    async ensureAssetShareToken(asset) {
        if (asset.share_token) {
            return asset.share_token;
        }
        let token = (0, crypto_1.randomBytes)(32).toString('hex');
        for (let attempt = 0; attempt < 5; attempt += 1) {
            const existing = await this.assetRepo.findOne({ where: { share_token: token } });
            if (!existing) {
                asset.share_token = token;
                await this.assetRepo.save(asset);
                return token;
            }
            token = (0, crypto_1.randomBytes)(32).toString('hex');
        }
        throw new common_1.ConflictException('Failed to generate a unique share token');
    }
    async updateInviteProgress(inviteId, totalItems) {
        const submittedCount = await this.submissionRepo.count({ where: { invite_id: inviteId } });
        let status = 'PENDING';
        if (totalItems > 0 && submittedCount >= totalItems) {
            status = 'FULFILLED';
        }
        else if (submittedCount > 0) {
            status = 'PARTIALLY_FULFILLED';
        }
        await this.inviteRepo.update(inviteId, {
            status,
            fulfilled_at: status === 'FULFILLED' ? new Date() : null,
        });
        return {
            status,
            submittedCount,
            totalItems,
        };
    }
};
exports.DocumentRequestService = DocumentRequestService;
exports.DocumentRequestService = DocumentRequestService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(document_request_template_entity_1.DocumentRequestTemplate)),
    __param(1, (0, typeorm_1.InjectRepository)(document_request_item_entity_1.DocumentRequestItem)),
    __param(2, (0, typeorm_1.InjectRepository)(document_request_invite_entity_1.DocumentRequestInvite)),
    __param(3, (0, typeorm_1.InjectRepository)(document_request_submission_entity_1.DocumentRequestSubmission)),
    __param(4, (0, typeorm_1.InjectRepository)(document_share_session_entity_1.DocumentShareSession)),
    __param(5, (0, typeorm_1.InjectRepository)(document_share_session_item_entity_1.DocumentShareSessionItem)),
    __param(6, (0, typeorm_1.InjectRepository)(asset_entity_1.Asset)),
    __param(7, (0, typeorm_1.InjectRepository)(user_entity_1.User)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        email_service_1.EmailService,
        verification_agent_service_1.VerificationAgentService,
        osint_intake_service_1.OsintIntakeService])
], DocumentRequestService);
