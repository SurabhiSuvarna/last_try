// import {
//     Injectable,
//     NotFoundException,
//     ForbiddenException,
//     BadRequestException,
//     ConflictException,
//     UnauthorizedException,
// } from '@nestjs/common';
// import { InjectRepository } from '@nestjs/typeorm';
// import { In, Repository } from 'typeorm';
// import { createHash, createHmac, randomBytes, timingSafeEqual } from 'crypto';
// import { DocumentRequestTemplate } from './document-request-template.entity';
// import { DocumentRequestItem } from './document-request-item.entity';
// import { DocumentRequestInvite, InviteIntelligenceStatus } from './document-request-invite.entity';
// import { DocumentRequestSubmission } from './document-request-submission.entity';
// import {
//     CreateTemplateDto,
//     AddItemsDto,
//     CreateInvitesDto,
//     SubmitDocumentDto,
//     CreateShareSessionDto,
//     RecordShareProofDto,
//     CreateDirectShareSessionDto,
// } from './dto/doc-request.dto';
// import { EmailService } from './email.service';
// import { Asset } from '../assets/asset.entity';
// import { User } from '../users/user.entity';
// import { DocumentShareSession } from './document-share-session.entity';
// import { DocumentShareSessionItem } from './document-share-session-item.entity';
// import { VerificationAgentService } from '../verification-agent/verification-agent.service';
// import type { VerificationAgentReport } from '../verification-agent/verification-agent.service';
// import { OsintIntakeService, OsintIntakeResult, OsintVerificationResult } from './osint-intake.service';

// export interface ListingCandidateIntelligence {
//     template_id: string;
//     invite_id: string;
//     candidate_email: string;
//     invite_status: DocumentRequestInvite['status'];
//     verification_report: VerificationAgentReport;
//     osint: OsintIntakeResult;
// }

// interface DirectShareTokenPayload {
//     version: 1;
//     type: 'USER_DIRECT_SHARE';
//     token_id: string;
//     shared_by_user_id: string;
//     shared_by_email: string;
//     created_at: string;
//     expires_at: string;
//     access_key_hash: string;
//     asset_ids: string[];
// }

// @Injectable()
// export class DocumentRequestService {
//     private readonly defaultShareSessionMinutes = 72 * 60;
//     private readonly maxShareSessionMinutes = 7 * 24 * 60;
//     private readonly maxDirectShareAssets = 20;
//     private readonly directShareSecret =
//         process.env.DIRECT_SHARE_SECRET ||
//         process.env.SHARE_CHALLENGE_SECRET ||
//         process.env.JWT_SECRET ||
//         'dev-direct-share-secret';

//     constructor(
//         @InjectRepository(DocumentRequestTemplate)
//         private readonly templateRepo: Repository<DocumentRequestTemplate>,

//         @InjectRepository(DocumentRequestItem)
//         private readonly itemRepo: Repository<DocumentRequestItem>,

//         @InjectRepository(DocumentRequestInvite)
//         private readonly inviteRepo: Repository<DocumentRequestInvite>,

//         @InjectRepository(DocumentRequestSubmission)
//         private readonly submissionRepo: Repository<DocumentRequestSubmission>,

//         @InjectRepository(DocumentShareSession)
//         private readonly shareSessionRepo: Repository<DocumentShareSession>,

//         @InjectRepository(DocumentShareSessionItem)
//         private readonly shareSessionItemRepo: Repository<DocumentShareSessionItem>,

//         @InjectRepository(Asset)
//         private readonly assetRepo: Repository<Asset>,

//         @InjectRepository(User)
//         private readonly userRepo: Repository<User>,

//         private readonly emailService: EmailService,
//         private readonly verificationAgentService: VerificationAgentService,
//         private readonly osintIntakeService: OsintIntakeService,
//     ) { }

//     // ─── Step 1: Create Template ──────────────────────────────────────────────

//     async createTemplate(orgUserId: string, dto: CreateTemplateDto) {
//         if (!dto.template_name?.trim()) {
//             throw new BadRequestException('template_name is required');
//         }
//         const template = await this.templateRepo.save(
//             this.templateRepo.create({
//                 org_user_id: orgUserId,
//                 template_name: dto.template_name.trim(),
//             }),
//         );
//         return { template_id: template.template_id, template_name: template.template_name };
//     }

//     // ─── Step 2: Add Required Document Items ─────────────────────────────────

//     async addItems(templateId: string, orgUserId: string, dto: AddItemsDto) {
//         const template = await this._assertOrgOwns(templateId, orgUserId);
//         if (!dto.required_docs?.length) {
//             throw new BadRequestException('required_docs must have at least one entry');
//         }

//         const items = await this.itemRepo.save(
//             dto.required_docs.map((doc_type) =>
//                 this.itemRepo.create({ template_id: template.template_id, doc_type: doc_type.trim() }),
//             ),
//         );
//         return { items_added: items.length };
//     }

//     // ─── Step 3: Upload Email List → Create Invites ───────────────────────────

//     async createInvites(templateId: string, orgUserId: string, dto: CreateInvitesDto) {
//         const template = await this._assertOrgOwns(templateId, orgUserId);
//         if (!dto.emails?.length) {
//             throw new BadRequestException('emails must have at least one entry');
//         }

//         const uniqueEmails = [
//             ...new Set(dto.emails.map((e) => e.trim().toLowerCase()).filter(Boolean)),
//         ];

//         const invites = await this.inviteRepo.save(
//             uniqueEmails.map((email) =>
//                 this.inviteRepo.create({ template_id: template.template_id, email, status: 'PENDING' }),
//             ),
//         );

//         // Send invite emails
//         const items = await this.itemRepo.find({ where: { template_id: templateId } });
//         const requiredDocs = items.map((i) => i.doc_type);

//         const emailResults = await Promise.allSettled(
//             invites.map((inv) =>
//                 this.emailService.sendInviteEmail({
//                     to: inv.email,
//                     templateName: template.template_name,
//                     requiredDocs,
//                     inviteToken: inv.invite_token,
//                     appUrl: dto.appUrl,
//                 }),
//             ),
//         );

//         const emailsSent = emailResults.filter((r) => r.status === 'fulfilled' && r.value).length;

//         return { invites_sent: invites.length, emails_sent: emailsSent };
//     }

//     // ─── Org: List Templates With Progress ───────────────────────────────────

//     async listTemplates(orgUserId: string) {
//         const templates = await this.templateRepo.find({
//             where: { org_user_id: orgUserId },
//             relations: ['items', 'invites'],
//             order: { created_at: 'DESC' },
//         });

//         return templates.map((t) => ({
//             template_id: t.template_id,
//             template_name: t.template_name,
//             created_at: t.created_at,
//             required_docs: t.items.map((i) => i.doc_type),
//             invites_total: t.invites.length,
//             invites_pending: t.invites.filter((i) => i.status === 'PENDING').length,
//             invites_partial: t.invites.filter((i) => i.status === 'PARTIALLY_FULFILLED').length,
//             invites_fulfilled: t.invites.filter((i) => i.status === 'FULFILLED').length,
//         }));
//     }

//     // ─── Org: Template Detail — all invites + per-item submissions ────────────

//     async getTemplateDetail(templateId: string, orgUserId: string) {
//         await this._assertOrgOwns(templateId, orgUserId);

//         const template = await this.templateRepo.findOne({
//             where: { template_id: templateId },
//             relations: ['items', 'invites', 'invites.submissions'],
//         });
//         if (!template) throw new NotFoundException('Template not found');

//         const items = template.items ?? [];

//         return {
//             template_id: template.template_id,
//             template_name: template.template_name,
//             created_at: template.created_at,
//             required_docs: items.map((i) => ({ item_id: i.item_id, doc_type: i.doc_type })),
//             invites: (template.invites ?? []).map((inv) => {
//                 const submissionsByItem = new Map(
//                     (inv.submissions ?? []).map((s) => [s.item_id, s]),
//                 );
//                 return {
//                     invite_id: inv.invite_id,
//                     email: inv.email,
//                     status: inv.status,
//                     created_at: inv.created_at,
//                     fulfilled_at: inv.fulfilled_at,
//                     intelligence_status: inv.intelligence_status ?? 'NOT_STARTED',
//                     intelligence_generated_at: inv.intelligence_generated_at,
//                     intelligence_error: inv.intelligence_error,
//                     intelligence_report: inv.intelligence_report,
//                     items: items.map((item) => {
//                         const sub = submissionsByItem.get(item.item_id);
//                         return {
//                             item_id: item.item_id,
//                             doc_type: item.doc_type,
//                             submitted: !!sub,
//                             asset_id: sub?.asset_id ?? null,
//                             upload_note: sub?.upload_note ?? null,
//                         };
//                     }),
//                 };
//             }),
//         };
//     }

//     // ─── User: List My Invites With Per-Item Resolution ───────────────────────

//     async listMyInvites(email: string) {
//         const invites = await this.inviteRepo.find({
//             where: { email: email.toLowerCase() },
//             relations: ['template', 'template.items', 'submissions'],
//             order: { created_at: 'DESC' },
//         });

//         return invites.map((inv) => {
//             const items = inv.template?.items ?? [];
//             const submissionsByItem = new Map(
//                 inv.submissions?.map((s) => [s.item_id, s]) ?? [],
//             );

//             return {
//                 invite_id: inv.invite_id,
//                 invite_token: inv.invite_token,
//                 template_id: inv.template_id,
//                 template_name: inv.template?.template_name ?? '',
//                 status: inv.status,
//                 created_at: inv.created_at,
//                 fulfilled_at: inv.fulfilled_at,
//                 items: items.map((item) => {
//                     const sub = submissionsByItem.get(item.item_id);
//                     return {
//                         item_id: item.item_id,
//                         doc_type: item.doc_type,
//                         submitted: !!sub,
//                         submission_id: sub?.submission_id ?? null,
//                         asset_id: sub?.asset_id ?? null,
//                         upload_note: sub?.upload_note ?? null,
//                     };
//                 }),
//             };
//         });
//     }

//     // ─── User: List verified vault docs for direct temporary sharing ─────────

//     async listVerifiedAssetsForUserShare(params: {
//         userId: string;
//         walletAddress?: string;
//     }) {
//         const walletAddress = await this.resolveWalletAddress(params.userId, params.walletAddress);

//         const assets = await this.assetRepo
//             .createQueryBuilder('asset')
//             .where('LOWER(asset.owner_id) = :walletAddress', { walletAddress: walletAddress.toLowerCase() })
//             .orderBy('asset.created_at', 'DESC')
//             .getMany();

//         return assets
//             .filter((asset) => this.isVerifiedAsset(asset))
//             .map((asset) => ({
//                 asset_id: asset.asset_id,
//                 title: asset.title,
//                 type: asset.type,
//                 content_hash: asset.content_hash,
//                 created_at: asset.created_at.toISOString(),
//                 share_token: asset.share_token,
//             }));
//     }

//     // ─── User: Create direct temporary share session (outside invite flow) ───

//     async createDirectShareSession(params: {
//         userId: string;
//         userEmail: string;
//         walletAddress?: string;
//         appUrl?: string;
//         dto: CreateDirectShareSessionDto;
//     }) {
//         const rawAssetIds = params.dto.asset_ids ?? [];
//         const normalizedAssetIds = [...new Set(rawAssetIds.map((assetId) => assetId.trim()).filter(Boolean))];

//         if (!normalizedAssetIds.length) {
//             throw new BadRequestException('asset_ids must contain at least one entry');
//         }
//         if (normalizedAssetIds.length > this.maxDirectShareAssets) {
//             throw new BadRequestException(`You can share up to ${this.maxDirectShareAssets} documents per session`);
//         }

//         const walletAddress = await this.resolveWalletAddress(params.userId, params.walletAddress);

//         const assets = await this.assetRepo.find({ where: { asset_id: In(normalizedAssetIds) } });
//         if (assets.length !== normalizedAssetIds.length) {
//             throw new BadRequestException('One or more selected assets do not exist');
//         }

//         for (const asset of assets) {
//             if (asset.owner_id.toLowerCase() !== walletAddress.toLowerCase()) {
//                 throw new ForbiddenException(`Asset does not belong to your wallet: ${asset.asset_id}`);
//             }
//             if (!this.isVerifiedAsset(asset)) {
//                 throw new BadRequestException(`Asset is not verified on-chain: ${asset.asset_id}`);
//             }
//         }

//         const assetMap = new Map(assets.map((asset) => [asset.asset_id, asset]));
//         const selectedAssets: Asset[] = normalizedAssetIds.map((assetId) => assetMap.get(assetId)!);

//         for (const asset of selectedAssets) {
//             await this.ensureAssetShareToken(asset);
//         }

//         const shareSessionMinutes = this.normalizeShareSessionMinutes(params.dto.expires_in_minutes);
//         const now = new Date();
//         const accessExpiresAt = new Date(now.getTime() + shareSessionMinutes * 60_000);
//         const accessKey = this.generateAccessKey();
//         const accessKeyHash = this.hashAccessKey(accessKey);
//         const baseAppUrl = this.resolveAppBaseUrl(params.appUrl);

//         const payload: DirectShareTokenPayload = {
//             version: 1,
//             type: 'USER_DIRECT_SHARE',
//             token_id: randomBytes(16).toString('hex'),
//             shared_by_user_id: params.userId,
//             shared_by_email: params.userEmail.toLowerCase(),
//             created_at: now.toISOString(),
//             expires_at: accessExpiresAt.toISOString(),
//             access_key_hash: accessKeyHash,
//             asset_ids: normalizedAssetIds,
//         };

//         const accessToken = this.createSignedDirectShareToken(payload);
//         const accessLink = `${baseAppUrl}/shared-documents/${accessToken}`;

//         const recipientEmails = this.normalizeRecipientEmails(params.dto.recipient_emails);
//         let emailsSent = 0;

//         if (recipientEmails.length) {
//             const emailResults = await Promise.allSettled(
//                 recipientEmails.map((to) =>
//                     this.emailService.sendDirectShareEmail({
//                         to,
//                         sharedByEmail: payload.shared_by_email,
//                         documentTitles: selectedAssets.map((asset) => asset.title),
//                         accessLink,
//                         accessKey,
//                         expiresAt: accessExpiresAt.toISOString(),
//                     }),
//                 ),
//             );
//             emailsSent = emailResults.filter((result) => result.status === 'fulfilled' && result.value).length;
//         }

//         return {
//             session_type: 'USER_DIRECT',
//             session_id: payload.token_id,
//             status: 'ACTIVE' as const,
//             created_at: payload.created_at,
//             expires_at: payload.expires_at,
//             access_link: accessLink,
//             access_key: accessKey,
//             recipients_total: recipientEmails.length,
//             emails_sent: emailsSent,
//             shared_documents: selectedAssets.map((asset) => ({
//                 asset_id: asset.asset_id,
//                 title: asset.title,
//                 type: asset.type,
//                 share_token: asset.share_token!,
//                 share_link: `${baseAppUrl}/certificates/${asset.share_token!}`,
//             })),
//         };
//     }

//     // ─── User: Submit a Document for One Item ─────────────────────────────────

//     async submitDocument(inviteId: string, userEmail: string, dto: SubmitDocumentDto) {
//         if (!dto.asset_id && !dto.upload_note) {
//             throw new BadRequestException('Provide either asset_id or upload_note');
//         }

//         const invite = await this.inviteRepo.findOne({
//             where: { invite_id: inviteId },
//             relations: ['template', 'template.items', 'submissions'],
//         });
//         if (!invite) throw new NotFoundException('Invite not found');
//         if (invite.email !== userEmail.toLowerCase()) {
//             throw new ForbiddenException('This invite does not belong to your account');
//         }
//         if (invite.status === 'FULFILLED') {
//             throw new ConflictException('All documents already submitted');
//         }

//         // Validate item belongs to this invite's template
//         const item = invite.template?.items?.find((i) => i.item_id === dto.item_id);
//         if (!item) throw new BadRequestException('item_id does not belong to this invite');

//         const submittedAsset = dto.asset_id ? await this.bindSubmittedAssetToInvite(dto.asset_id, invite) : null;

//         // Upsert submission (allow re-submit to correct)
//         const existing = invite.submissions?.find((s) => s.item_id === dto.item_id);
//         if (existing) {
//             existing.asset_id = dto.asset_id ?? null;
//             existing.upload_note = dto.upload_note ?? null;
//             await this.submissionRepo.save(existing);
//         } else {
//             await this.submissionRepo.save(
//                 this.submissionRepo.create({
//                     invite_id: inviteId,
//                     item_id: dto.item_id,
//                     asset_id: dto.asset_id ?? null,
//                     upload_note: dto.upload_note ?? null,
//                 }),
//             );
//         }

//         const totalItems = invite.template?.items?.length ?? 0;
//         const progress = await this.updateInviteProgress(inviteId, totalItems);

//         if (progress.status === 'FULFILLED') {
//             await this.queueInviteIntelligence(inviteId);
//         } else if (submittedAsset) {
//             void this.osintIntakeService.ingestCandidateFromSubmission({
//     candidateEmail: invite.email,
//     asset: submittedAsset,
//     itemDocType: item.doc_type,
//     jobDescription: (invite.template?.items ?? []).map((i) => i.doc_type).join('\n'),
// }).catch((err) => {
//     console.warn(`[DocumentRequest] OSINT intake failed for ${invite.email}: ${err?.message || err}`);
// });
//         }

//         return {
//             invite_id: invite.invite_id,
//             status: progress.status,
//             submitted_count: progress.submittedCount,
//             total_items: progress.totalItems,
//             intelligence_status: progress.status === 'FULFILLED' ? 'RUNNING' : 'NOT_STARTED',
//         };
//     }

//     async analyzeInviteIntelligence(templateId: string, inviteId: string, orgUserId: string) {
//         const template = await this._assertOrgOwns(templateId, orgUserId);
//         await this.markInviteIntelligence(inviteId, 'RUNNING');
//         return this.generateAndStoreInviteIntelligence(inviteId, template.template_id);
//     }

//     // ─── User: List verified vault documents for this invite ─────────────────

//     async listVerifiedAssetsForInvite(params: {
//         inviteId: string;
//         userId: string;
//         userEmail: string;
//         walletAddress?: string;
//     }) {
//         const invite = await this.inviteRepo.findOne({
//             where: { invite_id: params.inviteId },
//             relations: ['template', 'template.items'],
//         });

//         if (!invite) throw new NotFoundException('Invite not found');
//         if (invite.email !== params.userEmail.toLowerCase()) {
//             throw new ForbiddenException('This invite does not belong to your account');
//         }
//         if (!invite.template) {
//             throw new NotFoundException('Invite template not found');
//         }

//         const walletAddress = await this.resolveWalletAddress(params.userId, params.walletAddress);

//         const assets = await this.assetRepo
//             .createQueryBuilder('asset')
//             .where('LOWER(asset.owner_id) = :walletAddress', { walletAddress: walletAddress.toLowerCase() })
//             .orderBy('asset.created_at', 'DESC')
//             .getMany();

//         const requiredDocs = invite.template?.items?.map((item) => item.doc_type.toLowerCase()) ?? [];

//         return assets
//             .filter((asset) => this.isVerifiedAsset(asset))
//             .map((asset) => ({
//                 asset_id: asset.asset_id,
//                 title: asset.title,
//                 type: asset.type,
//                 content_hash: asset.content_hash,
//                 created_at: asset.created_at.toISOString(),
//                 share_token: asset.share_token,
//                 suggested: requiredDocs.some((docType) =>
//                     asset.title.toLowerCase().includes(docType) || docType.includes(asset.title.toLowerCase()),
//                 ),
//             }));
//     }

//     private async bindSubmittedAssetToInvite(
//     assetId: string,
//     invite: DocumentRequestInvite,
//     loadedAsset?: Asset,
// ): Promise<Asset> {
//     const asset = loadedAsset ?? await this.assetRepo.findOne({ where: { asset_id: assetId } });
//     if (!asset) throw new BadRequestException('Asset not found');

//     const normalizedEmail = invite.email.trim().toLowerCase();
//     let changed = false;
//     if (!asset.recipient_email || asset.recipient_email.toLowerCase() !== normalizedEmail) {
//         asset.recipient_email = normalizedEmail;
//         changed = true;
//     }
//     // NOTE: request_id references certificate_requests, not doc request invites
//     // so we do NOT set it here to avoid foreign key violation

//     return changed ? this.assetRepo.save(asset) : asset;
// }

//     private async resolveInviteOsint(
//         invite: DocumentRequestInvite,
//         assetById: Map<string, Asset>,
//         candidateName?: string | null,
//     ): Promise<OsintIntakeResult> {
//         const submissions = invite.submissions ?? [];
//         const resumeSubmission =
//             submissions.find((submission) => {
//                 const asset = submission.asset_id ? assetById.get(submission.asset_id) : null;
//                 const haystack = `${submission.item?.doc_type ?? ''} ${asset?.title ?? ''} ${asset?.type ?? ''}`.toLowerCase();
//                 return /\b(resume|résumé|cv|curriculum vitae)\b/.test(haystack);
//             }) ?? submissions.find((submission) => !!submission.asset_id);

//         const asset = resumeSubmission?.asset_id ? assetById.get(resumeSubmission.asset_id) : null;
//         return this.osintIntakeService.ingestCandidateFromSubmission({
//     candidateEmail: invite.email,
//     candidateName,
//     asset,
//     itemDocType: resumeSubmission?.item?.doc_type,
//     jobDescription: (invite.template?.items ?? []).map((i) => i.doc_type).join('\n'),
// });
//     }

//     private async queueInviteIntelligence(inviteId: string) {
//         await this.markInviteIntelligence(inviteId, 'RUNNING');
//         void this.generateAndStoreInviteIntelligence(inviteId).catch((err) => {
//             console.warn(`[DocumentRequest] intelligence failed for invite ${inviteId}: ${err?.message || err}`);
//         });
//     }

//     private async markInviteIntelligence(
//         inviteId: string,
//         status: InviteIntelligenceStatus,
//         error?: string | null,
//     ) {
//         await this.inviteRepo.update(inviteId, {
//             intelligence_status: status,
//             intelligence_error: error ?? null,
//             ...(status === 'RUNNING' ? { intelligence_generated_at: null } : {}),
//         });
//     }

//     private async generateAndStoreInviteIntelligence(
//         inviteId: string,
//         expectedTemplateId?: string,
//     ): Promise<ListingCandidateIntelligence> {
//         try {
//             const invite = await this.inviteRepo.findOne({
//                 where: expectedTemplateId
//                     ? { invite_id: inviteId, template_id: expectedTemplateId }
//                     : { invite_id: inviteId },
//                 relations: ['template', 'template.items', 'submissions', 'submissions.item'],
//             });
//             if (!invite) throw new NotFoundException('Invite not found');

//             const assetIds = (invite.submissions ?? [])
//                 .map((submission) => submission.asset_id)
//                 .filter((assetId): assetId is string => !!assetId);
//             const assets = assetIds.length ? await this.assetRepo.find({ where: { asset_id: In(assetIds) } }) : [];
//             const assetById = new Map(assets.map((asset) => [asset.asset_id, asset]));

//             for (const submission of invite.submissions ?? []) {
//                 const asset = submission.asset_id ? assetById.get(submission.asset_id) : null;
//                 if (asset) {
//                     await this.bindSubmittedAssetToInvite(asset.asset_id, invite, asset);
//                 }
//             }

//             const requirementsText = (invite.template?.items ?? [])
//                 .map((item) => item.doc_type)
//                 .filter(Boolean)
//                 .join('\n');
//             const candidate = await this.userRepo.findOne({ where: { email: invite.email } });

//             const [report, osint] = await Promise.all([
//                 this.verificationAgentService.analyzeAssets(invite.email, requirementsText, assets),
//                 this.resolveInviteOsint(invite, assetById, candidate?.full_name),
//             ]);

//             const intelligence: ListingCandidateIntelligence = {
//                 template_id: invite.template_id,
//                 invite_id: invite.invite_id,
//                 candidate_email: invite.email,
//                 invite_status: invite.status,
//                 verification_report: report,
//                 osint,
//             };

//             await this.inviteRepo.update(invite.invite_id, {
//                 intelligence_status: 'READY',
//                 intelligence_report: intelligence as unknown as Record<string, unknown>,
//                 intelligence_error: null,
//                 intelligence_generated_at: new Date(),
//             } as any);

//             return intelligence;
//         } catch (err: any) {
//             const message = err?.message || 'Could not generate document intelligence';
//             await this.inviteRepo.update(inviteId, {
//                 intelligence_status: 'FAILED',
//                 intelligence_error: message,
//                 intelligence_generated_at: new Date(),
//             });
//             throw err;
//         }
//     }

//     // ─── User: Create temporary share session with selected verified docs ─────

//     async createShareSession(params: {
//         inviteId: string;
//         userId: string;
//         userEmail: string;
//         walletAddress?: string;
//         appUrl?: string;
//         dto: CreateShareSessionDto;
//     }) {
//         const selections = params.dto.selections ?? [];
//         if (!selections.length) {
//             throw new BadRequestException('At least one document selection is required');
//         }

//         const uniqueItemIds = new Set(selections.map((selection) => selection.item_id));
//         if (uniqueItemIds.size !== selections.length) {
//             throw new BadRequestException('Duplicate item_id in selections is not allowed');
//         }

//         const invite = await this.inviteRepo.findOne({
//             where: { invite_id: params.inviteId },
//             relations: ['template', 'template.items', 'submissions'],
//         });

//         if (!invite) throw new NotFoundException('Invite not found');
//         if (invite.email !== params.userEmail.toLowerCase()) {
//             throw new ForbiddenException('This invite does not belong to your account');
//         }
//         if (!invite.template) {
//             throw new NotFoundException('Invite template not found');
//         }

//         const walletAddress = await this.resolveWalletAddress(params.userId, params.walletAddress);

//         const templateItems = invite.template?.items ?? [];
//         const itemMap = new Map(templateItems.map((item) => [item.item_id, item]));

//         for (const selection of selections) {
//             if (!itemMap.has(selection.item_id)) {
//                 throw new BadRequestException(`item_id does not belong to this invite: ${selection.item_id}`);
//             }
//         }

//         const assetIds = selections.map((selection) => selection.asset_id);
//         const assets = await this.assetRepo.find({ where: { asset_id: In(assetIds) } });
//         if (assets.length !== assetIds.length) {
//             throw new BadRequestException('One or more selected assets do not exist');
//         }

//         const assetMap = new Map(assets.map((asset) => [asset.asset_id, asset]));

//         for (const selection of selections) {
//             const asset = assetMap.get(selection.asset_id);
//             if (!asset) {
//                 throw new BadRequestException(`Asset not found: ${selection.asset_id}`);
//             }
//             if (asset.owner_id.toLowerCase() !== walletAddress.toLowerCase()) {
//                 throw new ForbiddenException(`Asset does not belong to your wallet: ${selection.asset_id}`);
//             }
//             if (!this.isVerifiedAsset(asset)) {
//                 throw new BadRequestException(`Asset is not verified on-chain: ${selection.asset_id}`);
//             }
//         }

//         const shareSessionMinutes = this.normalizeShareSessionMinutes(params.dto.expires_in_minutes);
//         const now = new Date();
//         const accessExpiresAt = new Date(now.getTime() + shareSessionMinutes * 60_000);

//         const baseAppUrl = this.resolveAppBaseUrl(params.appUrl);
//         const accessToken = randomBytes(32).toString('hex');
//         const accessKey = this.generateAccessKey();
//         const accessKeyHash = this.hashAccessKey(accessKey);

//         const existingSubmissionsByItem = new Map(
//             (invite.submissions ?? []).map((submission) => [submission.item_id, submission]),
//         );

//         for (const selection of selections) {
//             const existing = existingSubmissionsByItem.get(selection.item_id);
//             if (existing) {
//                 existing.asset_id = selection.asset_id;
//                 existing.upload_note = null;
//                 await this.submissionRepo.save(existing);
//                 continue;
//             }

//             await this.submissionRepo.save(
//                 this.submissionRepo.create({
//                     invite_id: invite.invite_id,
//                     item_id: selection.item_id,
//                     asset_id: selection.asset_id,
//                     upload_note: null,
//                 }),
//             );
//         }

//         const shareItemPayload: Array<{
//             item_id: string;
//             doc_type: string;
//             asset_id: string;
//             title: string;
//             share_token: string;
//             content_hash: string;
//         }> = [];

//         for (const selection of selections) {
//             const item = itemMap.get(selection.item_id)!;
//             const asset = assetMap.get(selection.asset_id)!;
//             const shareToken = await this.ensureAssetShareToken(asset);
//             shareItemPayload.push({
//                 item_id: item.item_id,
//                 doc_type: item.doc_type,
//                 asset_id: asset.asset_id,
//                 title: asset.title,
//                 share_token: shareToken,
//                 content_hash: asset.content_hash!,
//             });
//         }

//         const proofCommitmentHash = this.buildShareProofCommitmentHash({
//             invite_id: invite.invite_id,
//             template_id: invite.template_id,
//             org_user_id: invite.template?.org_user_id ?? '',
//             shared_by_user_id: params.userId,
//             shared_by_email: params.userEmail.toLowerCase(),
//             created_at: now.toISOString(),
//             expires_at: accessExpiresAt.toISOString(),
//             items: shareItemPayload
//                 .map((item) => ({
//                     item_id: item.item_id,
//                     asset_id: item.asset_id,
//                     share_token: item.share_token,
//                     content_hash: item.content_hash,
//                 }))
//                 .sort((a, b) => a.item_id.localeCompare(b.item_id)),
//         });

//         const session = await this.shareSessionRepo.save(
//             this.shareSessionRepo.create({
//                 invite_id: invite.invite_id,
//                 template_id: invite.template_id,
//                 org_user_id: invite.template.org_user_id,
//                 shared_by_user_id: params.userId,
//                 shared_by_email: params.userEmail.toLowerCase(),
//                 access_token: accessToken,
//                 access_key_hash: accessKeyHash,
//                 access_expires_at: accessExpiresAt,
//                 status: 'ACTIVE',
//                 proof_commitment_hash: proofCommitmentHash,
//                 proof_certificate_id: null,
//                 proof_tx_hash: null,
//                 proof_chain_id: null,
//                 proof_recorded_at: null,
//             }),
//         );

//         await this.shareSessionItemRepo.save(
//             shareItemPayload.map((entry) =>
//                 this.shareSessionItemRepo.create({
//                     session_id: session.session_id,
//                     item_id: entry.item_id,
//                     asset_id: entry.asset_id,
//                     share_token: entry.share_token,
//                 }),
//             ),
//         );

//         const progress = await this.updateInviteProgress(invite.invite_id, templateItems.length);
//         if (progress.status === 'FULFILLED') {
//             await this.queueInviteIntelligence(invite.invite_id);
//         }

//         return {
//             session_id: session.session_id,
//             invite_id: invite.invite_id,
//             status: session.status,
//             created_at: session.created_at,
//             expires_at: session.access_expires_at,
//             access_link: `${baseAppUrl}/shared-documents/${session.access_token}`,
//             access_key: accessKey,
//             proof_commitment_hash: session.proof_commitment_hash,
//             proof_recorded: !!session.proof_recorded_at,
//             invite_progress: {
//                 status: progress.status,
//                 submitted_count: progress.submittedCount,
//                 total_items: progress.totalItems,
//             },
//             shared_documents: shareItemPayload.map((entry) => ({
//                 item_id: entry.item_id,
//                 doc_type: entry.doc_type,
//                 asset_id: entry.asset_id,
//                 title: entry.title,
//                 share_token: entry.share_token,
//                 share_link: `${baseAppUrl}/certificates/${entry.share_token}`,
//             })),
//         };
//     }

//     // ─── User: Record blockchain proof for a share session ───────────────────

//     async recordShareSessionProof(params: {
//         sessionId: string;
//         userId: string;
//         userEmail: string;
//         dto: RecordShareProofDto;
//     }) {
//         if (!/^0x[a-fA-F0-9]{64}$/.test(params.dto.proof_commitment_hash)) {
//             throw new BadRequestException('proof_commitment_hash must be a 32-byte hex string');
//         }
//         if (!/^0x[a-fA-F0-9]{64}$/.test(params.dto.proof_tx_hash)) {
//             throw new BadRequestException('proof_tx_hash must be a 32-byte hex string');
//         }

//         if (
//             params.dto.proof_chain_id !== undefined &&
//             (!Number.isInteger(params.dto.proof_chain_id) || params.dto.proof_chain_id <= 0)
//         ) {
//             throw new BadRequestException('proof_chain_id must be a positive integer when provided');
//         }

//         const session = await this.shareSessionRepo.findOne({ where: { session_id: params.sessionId } });
//         if (!session) {
//             throw new NotFoundException('Share session not found');
//         }

//         if (session.shared_by_user_id !== params.userId || session.shared_by_email !== params.userEmail.toLowerCase()) {
//             throw new ForbiddenException('You are not allowed to modify this share session');
//         }

//         if (session.proof_commitment_hash.toLowerCase() !== params.dto.proof_commitment_hash.toLowerCase()) {
//             throw new BadRequestException('proof_commitment_hash does not match this share session');
//         }

//         session.proof_tx_hash = params.dto.proof_tx_hash;
//         session.proof_certificate_id = params.dto.proof_certificate_id?.trim() || null;
//         session.proof_chain_id = params.dto.proof_chain_id ?? null;
//         session.proof_recorded_at = new Date();
//         session.status = 'COMPLETED';

//         await this.shareSessionRepo.save(session);

//         return {
//             session_id: session.session_id,
//             proof_commitment_hash: session.proof_commitment_hash,
//             proof_tx_hash: session.proof_tx_hash,
//             proof_certificate_id: session.proof_certificate_id,
//             proof_chain_id: session.proof_chain_id,
//             proof_recorded_at: session.proof_recorded_at,
//             status: session.status,
//         };
//     }

//     // ─── Public: Access share session via secure key + link ──────────────────

//     async accessShareSession(accessToken: string, accessKey: string, appUrl?: string) {
//         if (!accessKey?.trim()) {
//             throw new BadRequestException('access_key is required');
//         }

//         const session = await this.shareSessionRepo.findOne({
//             where: { access_token: accessToken },
//             relations: ['items', 'items.item', 'invite', 'invite.template'],
//         });

//         if (!session) {
//             return this.accessDirectShareSession(accessToken, accessKey, appUrl);
//         }

//         if (session.status === 'REVOKED') {
//             throw new ForbiddenException('Share session has been revoked');
//         }

//         const now = Date.now();
//         const expired = now > session.access_expires_at.getTime();
//         if (expired) {
//             if (session.status !== 'EXPIRED') {
//                 await this.shareSessionRepo.update(session.session_id, { status: 'EXPIRED' });
//             }
//             throw new ForbiddenException('Share session has expired');
//         }

//         if (!this.compareAccessKey(accessKey.trim(), session.access_key_hash)) {
//             throw new UnauthorizedException('Invalid access key');
//         }

//         const baseAppUrl = this.resolveAppBaseUrl(appUrl);

//         return {
//             session_id: session.session_id,
//             invite_id: session.invite_id,
//             template_name: session.invite?.template?.template_name ?? 'Document Share Session',
//             shared_by_email: session.shared_by_email,
//             created_at: session.created_at,
//             expires_at: session.access_expires_at,
//             proof: {
//                 commitment_hash: session.proof_commitment_hash,
//                 tx_hash: session.proof_tx_hash,
//                 certificate_id: session.proof_certificate_id,
//                 chain_id: session.proof_chain_id,
//                 recorded_at: session.proof_recorded_at,
//             },
//             documents: (session.items ?? []).map((entry) => ({
//                 item_id: entry.item_id,
//                 doc_type: entry.item?.doc_type ?? 'Document',
//                 asset_id: entry.asset_id,
//                 share_token: entry.share_token,
//                 share_link: `${baseAppUrl}/certificates/${entry.share_token}`,
//             })),
//         };
//     }

//     // ─── Token-based invite lookup (for public invite links) ──────────────────

//     async getInviteByToken(token: string) {
//         const invite = await this.inviteRepo.findOne({
//             where: { invite_token: token as unknown as string },
//             relations: ['template', 'template.items', 'submissions'],
//         });
//         if (!invite) throw new NotFoundException('Invalid invite token');
//         return invite;
//     }

//     // ─── Public: Get posting info for self-apply page (no auth required) ──────

//     async listPublicPostings() {
//         const templates = await this.templateRepo
//             .createQueryBuilder('template')
//             .innerJoinAndSelect('template.items', 'item')
//             .leftJoinAndSelect('template.org_user', 'org_user')
//             .orderBy('template.created_at', 'DESC')
//             .take(100)
//             .getMany();

//         return templates.map((template) => ({
//     template_id: template.template_id,
//     template_name: template.template_name,
//     job_description: template.job_description ?? null,  // ← ADD THIS
//     organization_name: template.org_user?.full_name ?? 'Certisure organization',
//     created_at: template.created_at,
//     required_docs: (template.items ?? []).map((item) => ({
//         item_id: item.item_id,
//         doc_type: item.doc_type,
//     })),
// }));
//     }

//     async getTemplatePosting(templateId: string) {
//         const template = await this.templateRepo.findOne({
//             where: { template_id: templateId },
//             relations: ['items', 'org_user'],
//         });
//         if (!template) throw new NotFoundException('Posting not found');

//         return {
//     template_id: template.template_id,
//     template_name: template.template_name,
//     job_description: template.job_description ?? null,  // ← ADD THIS
//     organization_name: template.org_user?.full_name ?? 'Certisure organization',
//     created_at: template.created_at,
//     required_docs: (template.items ?? []).map((item) => ({
//         item_id: item.item_id,
//         doc_type: item.doc_type,
//     })),
// };
//     }

//     // ─── User: Self-apply to a posting (one invite per account per template) ───

//   async selfApply(templateId: string, userId: string, userEmail: string, resume?: Express.Multer.File) {
//         const template = await this.templateRepo.findOne({
//             where: { template_id: templateId },
//             relations: ['items'],
//         });
//         if (!template) throw new NotFoundException('Posting not found');
//         if (!template.items?.length) {
//             throw new BadRequestException('This posting has no required documents yet');
//         }

//         const normalizedEmail = userEmail.trim().toLowerCase();

//         // Duplicate guard — one application per email per template
//         const existing = await this.inviteRepo.findOne({
//             where: { template_id: templateId, email: normalizedEmail },
//         });

//         if (existing) {
//     let verification: any = undefined;
//     try {
//         const applicant = await this.userRepo.findOne({ where: { user_id: userId } });
//         const osintResult = await this.osintIntakeService.ingestCandidateFromSubmission({
//             candidateEmail: normalizedEmail,
//             candidateName: applicant?.full_name,
//             jobDescription: template.job_description || template.template_name,
//             resume,
//         });
//         if (osintResult?.verification) {
//     verification = osintResult.verification;
// } else if (osintResult?.result && (osintResult.result as any)?.verification) {
//     verification = (osintResult.result as any).verification;
// }
//     } catch (err: any) {
//         console.warn(`[DocumentRequest] OSINT re-run failed: ${err?.message}`);
//     }
//     return {
//         invite_id: existing.invite_id,
//         invite_token: existing.invite_token,
//         already_applied: true,
//         ...(verification ? { verification } : {}),
//     };
// }

//         const invite = await this.inviteRepo.save(
//             this.inviteRepo.create({
//                 template_id: templateId,
//                 email: normalizedEmail,
//                 status: 'PENDING',
//             }),
//         );

//         const applicant = await this.userRepo.findOne({ where: { user_id: userId } });
//         let verification: any = undefined;
// try {
//     const osintResult = await this.osintIntakeService.ingestCandidateFromSubmission({
//     candidateEmail: normalizedEmail,
//     candidateName: applicant?.full_name,
//     jobDescription: (template.items ?? []).map((i) => i.doc_type).join('\n'),
//     resume,
// });
//     if (osintResult?.verification) {
//         verification = osintResult.verification;
//     } else if (osintResult?.result && (osintResult.result as any)?.verification) {
//         verification = (osintResult.result as any).verification;
//     }
// } catch (err: any) {
//     console.warn(`[DocumentRequest] OSINT intake failed for ${normalizedEmail}: ${err?.message || err}`);
// }

// return {
//     invite_id: invite.invite_id,
//     invite_token: invite.invite_token,
//     already_applied: false,
//     ...(verification ? { verification } : {}),
// };
//     }

//     // ─── Helpers ──────────────────────────────────────────────────────────────

//     private async _assertOrgOwns(templateId: string, orgUserId: string) {
//         const t = await this.templateRepo.findOne({ where: { template_id: templateId } });
//         if (!t) throw new NotFoundException('Template not found');
//         if (t.org_user_id !== orgUserId) {
//             throw new ForbiddenException('You do not own this template');
//         }
//         return t;
//     }

//     private async accessDirectShareSession(accessToken: string, accessKey: string, appUrl?: string) {
//         const payload = this.verifyDirectShareToken(accessToken);

//         const nowMs = Date.now();
//         const expiresAtMs = new Date(payload.expires_at).getTime();
//         if (Number.isNaN(expiresAtMs) || nowMs > expiresAtMs) {
//             throw new ForbiddenException('Share session has expired');
//         }

//         if (!this.compareAccessKey(accessKey.trim(), payload.access_key_hash)) {
//             throw new UnauthorizedException('Invalid access key');
//         }

//         const assets = await this.assetRepo.find({ where: { asset_id: In(payload.asset_ids) } });
//         if (assets.length !== payload.asset_ids.length) {
//             throw new NotFoundException('One or more shared documents are no longer available');
//         }

//         const assetMap = new Map(assets.map((asset) => [asset.asset_id, asset]));
//         const orderedAssets = payload.asset_ids.map((assetId) => assetMap.get(assetId)!);

//         const baseAppUrl = this.resolveAppBaseUrl(appUrl);

//         return {
//             session_id: payload.token_id,
//             invite_id: payload.token_id,
//             template_name: 'Direct Document Share',
//             shared_by_email: payload.shared_by_email,
//             created_at: payload.created_at,
//             expires_at: payload.expires_at,
//             proof: {
//                 commitment_hash: null,
//                 tx_hash: null,
//                 certificate_id: null,
//                 chain_id: null,
//                 recorded_at: null,
//             },
//             documents: orderedAssets.map((asset) => {
//                 if (!asset.share_token) {
//                     throw new NotFoundException('A shared document link is no longer available');
//                 }

//                 return {
//                     item_id: asset.asset_id,
//                     doc_type: asset.type || 'Document',
//                     asset_id: asset.asset_id,
//                     share_token: asset.share_token,
//                     share_link: `${baseAppUrl}/certificates/${asset.share_token}`,
//                 };
//             }),
//         };
//     }

//     private createSignedDirectShareToken(payload: DirectShareTokenPayload): string {
//         const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
//         const signature = createHmac('sha256', this.directShareSecret)
//             .update(encodedPayload)
//             .digest('base64url');
//         return `${encodedPayload}.${signature}`;
//     }

//     private verifyDirectShareToken(token: string): DirectShareTokenPayload {
//         const [encodedPayload, signature] = token.split('.');
//         if (!encodedPayload || !signature) {
//             throw new NotFoundException('Share session not found');
//         }

//         const expectedSignature = createHmac('sha256', this.directShareSecret)
//             .update(encodedPayload)
//             .digest('base64url');
//         const expectedBuffer = Buffer.from(expectedSignature, 'utf8');
//         const signatureBuffer = Buffer.from(signature, 'utf8');

//         if (
//             expectedBuffer.length !== signatureBuffer.length ||
//             !timingSafeEqual(expectedBuffer, signatureBuffer)
//         ) {
//             throw new NotFoundException('Share session not found');
//         }

//         let parsed: unknown;
//         try {
//             parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as unknown;
//         } catch {
//             throw new NotFoundException('Share session not found');
//         }

//         if (!parsed || typeof parsed !== 'object') {
//             throw new NotFoundException('Share session not found');
//         }

//         const payload = parsed as Partial<DirectShareTokenPayload>;
//         const hasInvalidShape =
//             payload.version !== 1 ||
//             payload.type !== 'USER_DIRECT_SHARE' ||
//             typeof payload.token_id !== 'string' ||
//             typeof payload.shared_by_user_id !== 'string' ||
//             typeof payload.shared_by_email !== 'string' ||
//             typeof payload.created_at !== 'string' ||
//             typeof payload.expires_at !== 'string' ||
//             typeof payload.access_key_hash !== 'string' ||
//             !Array.isArray(payload.asset_ids) ||
//             payload.asset_ids.some((assetId) => typeof assetId !== 'string');

//         if (hasInvalidShape) {
//             throw new NotFoundException('Share session not found');
//         }

//         return payload as DirectShareTokenPayload;
//     }

//     private normalizeRecipientEmails(recipientEmails?: string[]): string[] {
//         if (!recipientEmails?.length) {
//             return [];
//         }

//         const deduped = [...new Set(recipientEmails.map((email) => email.trim().toLowerCase()).filter(Boolean))];
//         const invalid = deduped.find((email) => !this.isValidEmail(email));
//         if (invalid) {
//             throw new BadRequestException(`Invalid recipient email: ${invalid}`);
//         }

//         return deduped;
//     }

//     private isValidEmail(value: string): boolean {
//         return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
//     }

//     private async resolveWalletAddress(userId: string, walletAddressFromJwt?: string): Promise<string> {
//         const fromJwt = walletAddressFromJwt?.trim();
//         if (fromJwt) {
//             return fromJwt.toLowerCase();
//         }

//         const user = await this.userRepo.findOne({ where: { user_id: userId } });
//         const walletAddress = user?.wallet_address?.trim();
//         if (!walletAddress) {
//             throw new BadRequestException('Wallet address is required to share verified documents');
//         }

//         return walletAddress.toLowerCase();
//     }

//     private isVerifiedAsset(asset: Asset): boolean {
//         return !!asset.content_hash && /^0x[a-fA-F0-9]{64}$/.test(asset.content_hash);
//     }

//     private normalizeShareSessionMinutes(value?: number): number {
//         if (value === undefined || value === null) {
//             return this.defaultShareSessionMinutes;
//         }
//         if (!Number.isInteger(value) || value <= 0) {
//             throw new BadRequestException('expires_in_minutes must be a positive integer');
//         }
//         return Math.min(value, this.maxShareSessionMinutes);
//     }

//     private resolveAppBaseUrl(appUrl?: string): string {
//         const configuredFrontend = process.env.FRONTEND_URL?.trim();
//         const fallback = process.env.APP_URL?.trim() || 'http://localhost:5173';
//         const candidate = appUrl?.trim();
//         return (configuredFrontend || candidate || fallback).replace(/\/+$/, '');
//     }

//     private generateAccessKey(): string {
//         return randomBytes(18).toString('base64url');
//     }

//     private hashAccessKey(accessKey: string): string {
//         return createHash('sha256').update(accessKey).digest('hex');
//     }

//     private compareAccessKey(providedAccessKey: string, storedHash: string): boolean {
//         const providedHash = this.hashAccessKey(providedAccessKey);
//         const providedBuffer = Buffer.from(providedHash, 'utf8');
//         const storedBuffer = Buffer.from(storedHash, 'utf8');

//         if (providedBuffer.length !== storedBuffer.length) {
//             return false;
//         }

//         return timingSafeEqual(providedBuffer, storedBuffer);
//     }

//     private buildShareProofCommitmentHash(payload: Record<string, unknown>): string {
//         return `0x${createHash('sha256').update(JSON.stringify(payload)).digest('hex')}`;
//     }

//     private async ensureAssetShareToken(asset: Asset): Promise<string> {
//         if (asset.share_token) {
//             return asset.share_token;
//         }

//         let token = randomBytes(32).toString('hex');
//         for (let attempt = 0; attempt < 5; attempt += 1) {
//             const existing = await this.assetRepo.findOne({ where: { share_token: token } });
//             if (!existing) {
//                 asset.share_token = token;
//                 await this.assetRepo.save(asset);
//                 return token;
//             }
//             token = randomBytes(32).toString('hex');
//         }

//         throw new ConflictException('Failed to generate a unique share token');
//     }

//     private async updateInviteProgress(inviteId: string, totalItems: number) {
//         const submittedCount = await this.submissionRepo.count({ where: { invite_id: inviteId } });

//         let status: DocumentRequestInvite['status'] = 'PENDING';
//         if (totalItems > 0 && submittedCount >= totalItems) {
//             status = 'FULFILLED';
//         } else if (submittedCount > 0) {
//             status = 'PARTIALLY_FULFILLED';
//         }

//         await this.inviteRepo.update(inviteId, {
//             status,
//             fulfilled_at: status === 'FULFILLED' ? new Date() : null,
//         });

//         return {
//             status,
//             submittedCount,
//             totalItems,
//         };
//     }
// }
import {
    Injectable,
    NotFoundException,
    ForbiddenException,
    BadRequestException,
    ConflictException,
    UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'crypto';
import { DocumentRequestTemplate } from './document-request-template.entity';
import { DocumentRequestItem } from './document-request-item.entity';
import { DocumentRequestInvite, InviteIntelligenceStatus } from './document-request-invite.entity';
import { DocumentRequestSubmission } from './document-request-submission.entity';
import {
    CreateTemplateDto,
    AddItemsDto,
    CreateInvitesDto,
    SubmitDocumentDto,
    CreateShareSessionDto,
    RecordShareProofDto,
    CreateDirectShareSessionDto,
} from './dto/doc-request.dto';
import { EmailService } from './email.service';
import { Asset } from '../assets/asset.entity';
import { User } from '../users/user.entity';
import { DocumentShareSession } from './document-share-session.entity';
import { DocumentShareSessionItem } from './document-share-session-item.entity';
import { VerificationAgentService } from '../verification-agent/verification-agent.service';
import type { VerificationAgentReport } from '../verification-agent/verification-agent.service';
import { OsintIntakeService, OsintIntakeResult } from './osint-intake.service';

export interface ListingCandidateIntelligence {
    template_id: string;
    invite_id: string;
    candidate_email: string;
    invite_status: DocumentRequestInvite['status'];
    verification_report: VerificationAgentReport;
    osint: OsintIntakeResult;
    ai_document_request: AiDocumentRequestResult;
}

export interface AiDocumentRequestResult {
    status: 'NONE' | 'REQUESTED' | 'ALREADY_REQUESTED' | 'EMAIL_FAILED';
    requested_docs: Array<{
        item_id: string;
        doc_type: string;
        requirement: string;
    }>;
    emails_sent: number;
    reason?: string;
}

interface DirectShareTokenPayload {
    version: 1;
    type: 'USER_DIRECT_SHARE';
    token_id: string;
    shared_by_user_id: string;
    shared_by_email: string;
    created_at: string;
    expires_at: string;
    access_key_hash: string;
    asset_ids: string[];
}

@Injectable()
export class DocumentRequestService {
    private readonly defaultShareSessionMinutes = 72 * 60;
    private readonly maxShareSessionMinutes = 7 * 24 * 60;
    private readonly maxDirectShareAssets = 20;
    private readonly directShareSecret =
        process.env.DIRECT_SHARE_SECRET ||
        process.env.SHARE_CHALLENGE_SECRET ||
        process.env.JWT_SECRET ||
        'dev-direct-share-secret';

    constructor(
        @InjectRepository(DocumentRequestTemplate)
        private readonly templateRepo: Repository<DocumentRequestTemplate>,

        @InjectRepository(DocumentRequestItem)
        private readonly itemRepo: Repository<DocumentRequestItem>,

        @InjectRepository(DocumentRequestInvite)
        private readonly inviteRepo: Repository<DocumentRequestInvite>,

        @InjectRepository(DocumentRequestSubmission)
        private readonly submissionRepo: Repository<DocumentRequestSubmission>,

        @InjectRepository(DocumentShareSession)
        private readonly shareSessionRepo: Repository<DocumentShareSession>,

        @InjectRepository(DocumentShareSessionItem)
        private readonly shareSessionItemRepo: Repository<DocumentShareSessionItem>,

        @InjectRepository(Asset)
        private readonly assetRepo: Repository<Asset>,

        @InjectRepository(User)
        private readonly userRepo: Repository<User>,

        private readonly emailService: EmailService,
        private readonly verificationAgentService: VerificationAgentService,
        private readonly osintIntakeService: OsintIntakeService,
    ) { }

    // ─── Step 1: Create Template ──────────────────────────────────────────────

    async createTemplate(orgUserId: string, dto: CreateTemplateDto) {
        if (!dto.template_name?.trim()) {
            throw new BadRequestException('template_name is required');
        }
        const template = await this.templateRepo.save(
            this.templateRepo.create({
                org_user_id: orgUserId,
                template_name: dto.template_name.trim(),
                job_requirement_text: dto.job_requirement_text?.trim() || null,
            }),
        );
        return {
            template_id: template.template_id,
            template_name: template.template_name,
            job_requirement_text: template.job_requirement_text,
        };
    }

    // ─── Step 2: Add Required Document Items ─────────────────────────────────

    async addItems(templateId: string, orgUserId: string, dto: AddItemsDto) {
        const template = await this._assertOrgOwns(templateId, orgUserId);
        if (!dto.required_docs?.length) {
            throw new BadRequestException('required_docs must have at least one entry');
        }

        const items = await this.itemRepo.save(
            dto.required_docs.map((doc_type) =>
                this.itemRepo.create({
                    template_id: template.template_id,
                    doc_type: doc_type.trim(),
                    requested_for_invite_id: null,
                    source: 'TEMPLATE',
                    requested_requirement: null,
                }),
            ),
        );
        return { items_added: items.length };
    }

    // ─── Step 3: Upload Email List → Create Invites ───────────────────────────

    async createInvites(templateId: string, orgUserId: string, dto: CreateInvitesDto) {
        const template = await this._assertOrgOwns(templateId, orgUserId);
        if (!dto.emails?.length) {
            throw new BadRequestException('emails must have at least one entry');
        }

        const uniqueEmails = [
            ...new Set(dto.emails.map((e) => e.trim().toLowerCase()).filter(Boolean)),
        ];

        const invites = await this.inviteRepo.save(
            uniqueEmails.map((email) =>
                this.inviteRepo.create({ template_id: template.template_id, email, status: 'PENDING' }),
            ),
        );

        // Send invite emails
        const items = await this.itemRepo.find({ where: { template_id: templateId } });
        const globalItems = this.getGlobalTemplateItems(items);
        const requiredDocs = globalItems.map((i) => i.doc_type);

        const emailResults = await Promise.allSettled(
            invites.map((inv) =>
                this.emailService.sendInviteEmail({
                    to: inv.email,
                    templateName: template.template_name,
                    requiredDocs,
                    inviteToken: inv.invite_token,
                    appUrl: dto.appUrl,
                }),
            ),
        );

        const emailsSent = emailResults.filter((r) => r.status === 'fulfilled' && r.value).length;

        return { invites_sent: invites.length, emails_sent: emailsSent };
    }

    // ─── Org: List Templates With Progress ───────────────────────────────────

    async listTemplates(orgUserId: string) {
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

    // ─── Org: Template Detail — all invites + per-item submissions ────────────

    async getTemplateDetail(templateId: string, orgUserId: string) {
        await this._assertOrgOwns(templateId, orgUserId);

        const template = await this.templateRepo.findOne({
            where: { template_id: templateId },
            relations: ['items', 'invites', 'invites.submissions'],
        });
        if (!template) throw new NotFoundException('Template not found');

        const items = template.items ?? [];
        const globalItems = this.getGlobalTemplateItems(items);

        return {
            template_id: template.template_id,
            template_name: template.template_name,
            job_requirement_text: template.job_requirement_text,
            created_at: template.created_at,
            required_docs: globalItems.map((i) => ({ item_id: i.item_id, doc_type: i.doc_type })),
            invites: (template.invites ?? []).map((inv) => {
                const submissionsByItem = new Map(
                    (inv.submissions ?? []).map((s) => [s.item_id, s]),
                );
                const inviteItems = this.getItemsForInvite(items, inv.invite_id);
                return {
                    invite_id: inv.invite_id,
                    email: inv.email,
                    status: inv.status,
                    created_at: inv.created_at,
                    fulfilled_at: inv.fulfilled_at,
                    intelligence_status: inv.intelligence_status ?? 'NOT_STARTED',
                    intelligence_generated_at: inv.intelligence_generated_at,
                    intelligence_error: inv.intelligence_error,
                    intelligence_report: inv.intelligence_report,
                    items: inviteItems.map((item) => {
                        const sub = submissionsByItem.get(item.item_id);
                        return {
                            item_id: item.item_id,
                            doc_type: item.doc_type,
                            source: item.source,
                            requested_requirement: item.requested_requirement,
                            submitted: !!sub,
                            asset_id: sub?.asset_id ?? null,
                            upload_note: sub?.upload_note ?? null,
                        };
                    }),
                };
            }),
        };
    }

    // ─── User: List My Invites With Per-Item Resolution ───────────────────────

    async listMyInvites(email: string) {
        const invites = await this.inviteRepo.find({
            where: { email: email.toLowerCase() },
            relations: ['template', 'template.items', 'submissions'],
            order: { created_at: 'DESC' },
        });

        return invites.map((inv) => {
            const items = this.getItemsForInvite(inv.template?.items ?? [], inv.invite_id);
            const submissionsByItem = new Map(
                inv.submissions?.map((s) => [s.item_id, s]) ?? [],
            );

            return {
                invite_id: inv.invite_id,
                invite_token: inv.invite_token,
                template_id: inv.template_id,
                template_name: inv.template?.template_name ?? '',
                status: inv.status,
                created_at: inv.created_at,
                fulfilled_at: inv.fulfilled_at,
                items: items.map((item) => {
                    const sub = submissionsByItem.get(item.item_id);
                    return {
                        item_id: item.item_id,
                        doc_type: item.doc_type,
                        source: item.source,
                        requested_requirement: item.requested_requirement,
                        submitted: !!sub,
                        submission_id: sub?.submission_id ?? null,
                        asset_id: sub?.asset_id ?? null,
                        upload_note: sub?.upload_note ?? null,
                    };
                }),
            };
        });
    }

    // ─── User: List verified vault docs for direct temporary sharing ─────────

    async listVerifiedAssetsForUserShare(params: {
        userId: string;
        walletAddress?: string;
    }) {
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

    // ─── User: Create direct temporary share session (outside invite flow) ───

    async createDirectShareSession(params: {
        userId: string;
        userEmail: string;
        walletAddress?: string;
        appUrl?: string;
        dto: CreateDirectShareSessionDto;
    }) {
        const rawAssetIds = params.dto.asset_ids ?? [];
        const normalizedAssetIds = [...new Set(rawAssetIds.map((assetId) => assetId.trim()).filter(Boolean))];

        if (!normalizedAssetIds.length) {
            throw new BadRequestException('asset_ids must contain at least one entry');
        }
        if (normalizedAssetIds.length > this.maxDirectShareAssets) {
            throw new BadRequestException(`You can share up to ${this.maxDirectShareAssets} documents per session`);
        }

        const walletAddress = await this.resolveWalletAddress(params.userId, params.walletAddress);

        const assets = await this.assetRepo.find({ where: { asset_id: In(normalizedAssetIds) } });
        if (assets.length !== normalizedAssetIds.length) {
            throw new BadRequestException('One or more selected assets do not exist');
        }

        for (const asset of assets) {
            if (asset.owner_id.toLowerCase() !== walletAddress.toLowerCase()) {
                throw new ForbiddenException(`Asset does not belong to your wallet: ${asset.asset_id}`);
            }
            if (!this.isVerifiedAsset(asset)) {
                throw new BadRequestException(`Asset is not verified on-chain: ${asset.asset_id}`);
            }
        }

        const assetMap = new Map(assets.map((asset) => [asset.asset_id, asset]));
        const selectedAssets: Asset[] = normalizedAssetIds.map((assetId) => assetMap.get(assetId)!);

        for (const asset of selectedAssets) {
            await this.ensureAssetShareToken(asset);
        }

        const shareSessionMinutes = this.normalizeShareSessionMinutes(params.dto.expires_in_minutes);
        const now = new Date();
        const accessExpiresAt = new Date(now.getTime() + shareSessionMinutes * 60_000);
        const accessKey = this.generateAccessKey();
        const accessKeyHash = this.hashAccessKey(accessKey);
        const baseAppUrl = this.resolveAppBaseUrl(params.appUrl);

        const payload: DirectShareTokenPayload = {
            version: 1,
            type: 'USER_DIRECT_SHARE',
            token_id: randomBytes(16).toString('hex'),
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
            const emailResults = await Promise.allSettled(
                recipientEmails.map((to) =>
                    this.emailService.sendDirectShareEmail({
                        to,
                        sharedByEmail: payload.shared_by_email,
                        documentTitles: selectedAssets.map((asset) => asset.title),
                        accessLink,
                        accessKey,
                        expiresAt: accessExpiresAt.toISOString(),
                    }),
                ),
            );
            emailsSent = emailResults.filter((result) => result.status === 'fulfilled' && result.value).length;
        }

        return {
            session_type: 'USER_DIRECT',
            session_id: payload.token_id,
            status: 'ACTIVE' as const,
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
                share_token: asset.share_token!,
                share_link: `${baseAppUrl}/certificates/${asset.share_token!}`,
            })),
        };
    }

    // ─── User: Submit a Document for One Item ─────────────────────────────────

    async submitDocument(inviteId: string, userEmail: string, dto: SubmitDocumentDto) {
        if (!dto.asset_id && !dto.upload_note) {
            throw new BadRequestException('Provide either asset_id or upload_note');
        }

        const invite = await this.inviteRepo.findOne({
            where: { invite_id: inviteId },
            relations: ['template', 'template.items', 'submissions'],
        });
        if (!invite) throw new NotFoundException('Invite not found');
        if (invite.email !== userEmail.toLowerCase()) {
            throw new ForbiddenException('This invite does not belong to your account');
        }
        if (invite.status === 'FULFILLED') {
            throw new ConflictException('All documents already submitted');
        }

        // Validate item belongs to this invite's template
        const inviteItems = this.getItemsForInvite(invite.template?.items ?? [], invite.invite_id);
        const item = inviteItems.find((i) => i.item_id === dto.item_id);
        if (!item) throw new BadRequestException('item_id does not belong to this invite');

        const submittedAsset = dto.asset_id ? await this.bindSubmittedAssetToInvite(dto.asset_id, invite) : null;

        // Upsert submission (allow re-submit to correct)
        const existing = invite.submissions?.find((s) => s.item_id === dto.item_id);
        if (existing) {
            existing.asset_id = dto.asset_id ?? null;
            existing.upload_note = dto.upload_note ?? null;
            await this.submissionRepo.save(existing);
        } else {
            await this.submissionRepo.save(
                this.submissionRepo.create({
                    invite_id: inviteId,
                    item_id: dto.item_id,
                    asset_id: dto.asset_id ?? null,
                    upload_note: dto.upload_note ?? null,
                }),
            );
        }

        const totalItems = inviteItems.length;
        const progress = await this.updateInviteProgress(inviteId, totalItems);

        if (progress.status === 'FULFILLED') {
            await this.queueInviteIntelligence(inviteId);
        } else if (submittedAsset) {
            void this.osintIntakeService.ingestCandidateFromSubmission({
                candidateEmail: invite.email,
                asset: submittedAsset,
                itemDocType: item.doc_type,
                jobDescription: invite.template?.job_requirement_text
                    || (invite.template?.items ?? []).map((i) => i.doc_type).join('\n'),
            }).catch((err) => {
                console.warn(`[DocumentRequest] OSINT intake failed for ${invite.email}: ${err?.message || err}`);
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

    async analyzeInviteIntelligence(templateId: string, inviteId: string, orgUserId: string) {
        const template = await this._assertOrgOwns(templateId, orgUserId);
        await this.markInviteIntelligence(inviteId, 'RUNNING');
        return this.generateAndStoreInviteIntelligence(inviteId, template.template_id);
    }

    // ─── User: List verified vault documents for this invite ─────────────────

    async listVerifiedAssetsForInvite(params: {
        inviteId: string;
        userId: string;
        userEmail: string;
        walletAddress?: string;
    }) {
        const invite = await this.inviteRepo.findOne({
            where: { invite_id: params.inviteId },
            relations: ['template', 'template.items'],
        });

        if (!invite) throw new NotFoundException('Invite not found');
        if (invite.email !== params.userEmail.toLowerCase()) {
            throw new ForbiddenException('This invite does not belong to your account');
        }
        if (!invite.template) {
            throw new NotFoundException('Invite template not found');
        }

        const walletAddress = await this.resolveWalletAddress(params.userId, params.walletAddress);

        const assets = await this.assetRepo
            .createQueryBuilder('asset')
            .where('LOWER(asset.owner_id) = :walletAddress', { walletAddress: walletAddress.toLowerCase() })
            .orderBy('asset.created_at', 'DESC')
            .getMany();

        const requiredDocs = this.getItemsForInvite(invite.template?.items ?? [], invite.invite_id)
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
                suggested: requiredDocs.some((docType) =>
                    asset.title.toLowerCase().includes(docType) || docType.includes(asset.title.toLowerCase()),
                ),
            }));
    }

    private async bindSubmittedAssetToInvite(
        assetId: string,
        invite: DocumentRequestInvite,
        loadedAsset?: Asset,
    ): Promise<Asset> {
        const asset = loadedAsset ?? await this.assetRepo.findOne({ where: { asset_id: assetId } });
        if (!asset) throw new BadRequestException('Asset not found');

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

    private async resolveInviteOsint(
        invite: DocumentRequestInvite,
        assetById: Map<string, Asset>,
        candidateName?: string | null,
    ): Promise<OsintIntakeResult> {
        const submissions = invite.submissions ?? [];
        const resumeSubmission =
            submissions.find((submission) => {
                const asset = submission.asset_id ? assetById.get(submission.asset_id) : null;
                const haystack = `${submission.item?.doc_type ?? ''} ${asset?.title ?? ''} ${asset?.type ?? ''}`.toLowerCase();
                return /\b(resume|résumé|cv|curriculum vitae)\b/.test(haystack);
            }) ?? submissions.find((submission) => !!submission.asset_id);

        const asset = resumeSubmission?.asset_id ? assetById.get(resumeSubmission.asset_id) : null;
        return this.osintIntakeService.ingestCandidateFromSubmission({
            candidateEmail: invite.email,
            candidateName,
            asset,
            itemDocType: resumeSubmission?.item?.doc_type,
            jobDescription: invite.template?.job_requirement_text
                || (invite.template?.items ?? []).map((i) => i.doc_type).join('\n'),
        });
    }

    private async queueInviteIntelligence(inviteId: string) {
        await this.markInviteIntelligence(inviteId, 'RUNNING');
        void this.generateAndStoreInviteIntelligence(inviteId).catch((err) => {
            console.warn(`[DocumentRequest] intelligence failed for invite ${inviteId}: ${err?.message || err}`);
        });
    }

    private async markInviteIntelligence(
        inviteId: string,
        status: InviteIntelligenceStatus,
        error?: string | null,
    ) {
        await this.inviteRepo.update(inviteId, {
            intelligence_status: status,
            intelligence_error: error ?? null,
            ...(status === 'RUNNING' ? { intelligence_generated_at: null } : {}),
        });
    }

    private async generateAndStoreInviteIntelligence(
        inviteId: string,
        expectedTemplateId?: string,
    ): Promise<ListingCandidateIntelligence> {
        try {
            const invite = await this.inviteRepo.findOne({
                where: expectedTemplateId
                    ? { invite_id: inviteId, template_id: expectedTemplateId }
                    : { invite_id: inviteId },
                relations: ['template', 'template.items', 'submissions', 'submissions.item'],
            });
            if (!invite) throw new NotFoundException('Invite not found');

            const assetIds = (invite.submissions ?? [])
                .map((submission) => submission.asset_id)
                .filter((assetId): assetId is string => !!assetId);
            const assets = assetIds.length ? await this.assetRepo.find({ where: { asset_id: In(assetIds) } }) : [];
            const assetById = new Map(assets.map((asset) => [asset.asset_id, asset]));

            for (const submission of invite.submissions ?? []) {
                const asset = submission.asset_id ? assetById.get(submission.asset_id) : null;
                if (asset) {
                    await this.bindSubmittedAssetToInvite(asset.asset_id, invite, asset);
                }
            }

            const globalTemplateItems = this.getGlobalTemplateItems(invite.template?.items ?? []);
            const requirementsText = invite.template?.job_requirement_text?.trim() || globalTemplateItems
                .map((item) => item.doc_type)
                .filter(Boolean)
                .join('\n');
            const candidate = await this.userRepo.findOne({ where: { email: invite.email } });

            const [report, osint] = await Promise.all([
                this.verificationAgentService.analyzeAssets(invite.email, requirementsText, assets),
                this.resolveInviteOsint(invite, assetById, candidate?.full_name),
            ]);
            const aiDocumentRequest = await this.createAiFollowUpDocumentRequests(invite, report);
            const refreshedItemCount = await this.countItemsForInvite(invite.template_id, invite.invite_id);
            const progress = await this.updateInviteProgress(invite.invite_id, refreshedItemCount);

            const intelligence: ListingCandidateIntelligence = {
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
                intelligence_report: intelligence as unknown as Record<string, unknown>,
                intelligence_error: null,
                intelligence_generated_at: new Date(),
            } as any);

            return intelligence;
        } catch (err: any) {
            const message = err?.message || 'Could not generate document intelligence';
            await this.inviteRepo.update(inviteId, {
                intelligence_status: 'FAILED',
                intelligence_error: message,
                intelligence_generated_at: new Date(),
            });
            throw err;
        }
    }

    // ─── User: Create temporary share session with selected verified docs ─────

    async createShareSession(params: {
        inviteId: string;
        userId: string;
        userEmail: string;
        walletAddress?: string;
        appUrl?: string;
        dto: CreateShareSessionDto;
    }) {
        const selections = params.dto.selections ?? [];
        if (!selections.length) {
            throw new BadRequestException('At least one document selection is required');
        }

        const uniqueItemIds = new Set(selections.map((selection) => selection.item_id));
        if (uniqueItemIds.size !== selections.length) {
            throw new BadRequestException('Duplicate item_id in selections is not allowed');
        }

        const invite = await this.inviteRepo.findOne({
            where: { invite_id: params.inviteId },
            relations: ['template', 'template.items', 'submissions'],
        });

        if (!invite) throw new NotFoundException('Invite not found');
        if (invite.email !== params.userEmail.toLowerCase()) {
            throw new ForbiddenException('This invite does not belong to your account');
        }
        if (!invite.template) {
            throw new NotFoundException('Invite template not found');
        }

        const walletAddress = await this.resolveWalletAddress(params.userId, params.walletAddress);

        const templateItems = this.getItemsForInvite(invite.template?.items ?? [], invite.invite_id);
        const itemMap = new Map(templateItems.map((item) => [item.item_id, item]));

        for (const selection of selections) {
            if (!itemMap.has(selection.item_id)) {
                throw new BadRequestException(`item_id does not belong to this invite: ${selection.item_id}`);
            }
        }

        const assetIds = selections.map((selection) => selection.asset_id);
        const assets = await this.assetRepo.find({ where: { asset_id: In(assetIds) } });
        if (assets.length !== assetIds.length) {
            throw new BadRequestException('One or more selected assets do not exist');
        }

        const assetMap = new Map(assets.map((asset) => [asset.asset_id, asset]));

        for (const selection of selections) {
            const asset = assetMap.get(selection.asset_id);
            if (!asset) {
                throw new BadRequestException(`Asset not found: ${selection.asset_id}`);
            }
            if (asset.owner_id.toLowerCase() !== walletAddress.toLowerCase()) {
                throw new ForbiddenException(`Asset does not belong to your wallet: ${selection.asset_id}`);
            }
            if (!this.isVerifiedAsset(asset)) {
                throw new BadRequestException(`Asset is not verified on-chain: ${selection.asset_id}`);
            }
        }

        const shareSessionMinutes = this.normalizeShareSessionMinutes(params.dto.expires_in_minutes);
        const now = new Date();
        const accessExpiresAt = new Date(now.getTime() + shareSessionMinutes * 60_000);

        const baseAppUrl = this.resolveAppBaseUrl(params.appUrl);
        const accessToken = randomBytes(32).toString('hex');
        const accessKey = this.generateAccessKey();
        const accessKeyHash = this.hashAccessKey(accessKey);

        const existingSubmissionsByItem = new Map(
            (invite.submissions ?? []).map((submission) => [submission.item_id, submission]),
        );

        for (const selection of selections) {
            const existing = existingSubmissionsByItem.get(selection.item_id);
            if (existing) {
                existing.asset_id = selection.asset_id;
                existing.upload_note = null;
                await this.submissionRepo.save(existing);
                continue;
            }

            await this.submissionRepo.save(
                this.submissionRepo.create({
                    invite_id: invite.invite_id,
                    item_id: selection.item_id,
                    asset_id: selection.asset_id,
                    upload_note: null,
                }),
            );
        }

        const shareItemPayload: Array<{
            item_id: string;
            doc_type: string;
            asset_id: string;
            title: string;
            share_token: string;
            content_hash: string;
        }> = [];

        for (const selection of selections) {
            const item = itemMap.get(selection.item_id)!;
            const asset = assetMap.get(selection.asset_id)!;
            const shareToken = await this.ensureAssetShareToken(asset);
            shareItemPayload.push({
                item_id: item.item_id,
                doc_type: item.doc_type,
                asset_id: asset.asset_id,
                title: asset.title,
                share_token: shareToken,
                content_hash: asset.content_hash!,
            });
        }

        const proofCommitmentHash = this.buildShareProofCommitmentHash({
            invite_id: invite.invite_id,
            template_id: invite.template_id,
            org_user_id: invite.template?.org_user_id ?? '',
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

        const session = await this.shareSessionRepo.save(
            this.shareSessionRepo.create({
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
            }),
        );

        await this.shareSessionItemRepo.save(
            shareItemPayload.map((entry) =>
                this.shareSessionItemRepo.create({
                    session_id: session.session_id,
                    item_id: entry.item_id,
                    asset_id: entry.asset_id,
                    share_token: entry.share_token,
                }),
            ),
        );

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

    // ─── User: Record blockchain proof for a share session ───────────────────

    async recordShareSessionProof(params: {
        sessionId: string;
        userId: string;
        userEmail: string;
        dto: RecordShareProofDto;
    }) {
        if (!/^0x[a-fA-F0-9]{64}$/.test(params.dto.proof_commitment_hash)) {
            throw new BadRequestException('proof_commitment_hash must be a 32-byte hex string');
        }
        if (!/^0x[a-fA-F0-9]{64}$/.test(params.dto.proof_tx_hash)) {
            throw new BadRequestException('proof_tx_hash must be a 32-byte hex string');
        }

        if (
            params.dto.proof_chain_id !== undefined &&
            (!Number.isInteger(params.dto.proof_chain_id) || params.dto.proof_chain_id <= 0)
        ) {
            throw new BadRequestException('proof_chain_id must be a positive integer when provided');
        }

        const session = await this.shareSessionRepo.findOne({ where: { session_id: params.sessionId } });
        if (!session) {
            throw new NotFoundException('Share session not found');
        }

        if (session.shared_by_user_id !== params.userId || session.shared_by_email !== params.userEmail.toLowerCase()) {
            throw new ForbiddenException('You are not allowed to modify this share session');
        }

        if (session.proof_commitment_hash.toLowerCase() !== params.dto.proof_commitment_hash.toLowerCase()) {
            throw new BadRequestException('proof_commitment_hash does not match this share session');
        }

        session.proof_tx_hash = params.dto.proof_tx_hash;
        session.proof_certificate_id = params.dto.proof_certificate_id?.trim() || null;
        session.proof_chain_id = params.dto.proof_chain_id ?? null;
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

    // ─── Public: Access share session via secure key + link ──────────────────

    async accessShareSession(accessToken: string, accessKey: string, appUrl?: string) {
        if (!accessKey?.trim()) {
            throw new BadRequestException('access_key is required');
        }

        const session = await this.shareSessionRepo.findOne({
            where: { access_token: accessToken },
            relations: ['items', 'items.item', 'invite', 'invite.template'],
        });

        if (!session) {
            return this.accessDirectShareSession(accessToken, accessKey, appUrl);
        }

        if (session.status === 'REVOKED') {
            throw new ForbiddenException('Share session has been revoked');
        }

        const now = Date.now();
        const expired = now > session.access_expires_at.getTime();
        if (expired) {
            if (session.status !== 'EXPIRED') {
                await this.shareSessionRepo.update(session.session_id, { status: 'EXPIRED' });
            }
            throw new ForbiddenException('Share session has expired');
        }

        if (!this.compareAccessKey(accessKey.trim(), session.access_key_hash)) {
            throw new UnauthorizedException('Invalid access key');
        }

        const baseAppUrl = this.resolveAppBaseUrl(appUrl);

        return {
            session_id: session.session_id,
            invite_id: session.invite_id,
            template_name: session.invite?.template?.template_name ?? 'Document Share Session',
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
            documents: (session.items ?? []).map((entry) => ({
                item_id: entry.item_id,
                doc_type: entry.item?.doc_type ?? 'Document',
                asset_id: entry.asset_id,
                share_token: entry.share_token,
                share_link: `${baseAppUrl}/certificates/${entry.share_token}`,
            })),
        };
    }

    // ─── Token-based invite lookup (for public invite links) ──────────────────

    async getInviteByToken(token: string) {
        const invite = await this.inviteRepo.findOne({
            where: { invite_token: token as unknown as string },
            relations: ['template', 'template.items', 'submissions'],
        });
        if (!invite) throw new NotFoundException('Invalid invite token');
        return invite;
    }

    // ─── Public: Get posting info for self-apply page (no auth required) ──────

    async listPublicPostings() {
        const templates = await this.templateRepo
            .createQueryBuilder('template')
            .innerJoinAndSelect('template.items', 'item')
            .leftJoinAndSelect('template.org_user', 'org_user')
            .where('item.requested_for_invite_id IS NULL')
            .orderBy('template.created_at', 'DESC')
            .take(100)
            .getMany();

        return templates.map((template) => ({
            template_id: template.template_id,
            template_name: template.template_name,
            job_requirement_text: template.job_requirement_text ?? null,
            organization_name: template.org_user?.full_name ?? 'Certisure organization',
            created_at: template.created_at,
            required_docs: this.getGlobalTemplateItems(template.items ?? []).map((item) => ({
                item_id: item.item_id,
                doc_type: item.doc_type,
            })),
        }));
    }

    async getTemplatePosting(templateId: string) {
        const template = await this.templateRepo.findOne({
            where: { template_id: templateId },
            relations: ['items', 'org_user'],
        });
        if (!template) throw new NotFoundException('Posting not found');

        return {
            template_id: template.template_id,
            template_name: template.template_name,
            job_requirement_text: template.job_requirement_text ?? null,
            organization_name: template.org_user?.full_name ?? 'Certisure organization',
            created_at: template.created_at,
            required_docs: this.getGlobalTemplateItems(template.items ?? []).map((item) => ({
                item_id: item.item_id,
                doc_type: item.doc_type,
            })),
        };
    }

    // ─── User: Self-apply to a posting (one invite per account per template) ───

    async selfApply(templateId: string, userId: string, userEmail: string, resume?: Express.Multer.File) {
        const template = await this.templateRepo.findOne({
            where: { template_id: templateId },
            relations: ['items'],
        });
        if (!template) throw new NotFoundException('Posting not found');
        if (!this.getGlobalTemplateItems(template.items ?? []).length) {
            throw new BadRequestException('This posting has no required documents yet');
        }

        const normalizedEmail = userEmail.trim().toLowerCase();

        // Duplicate guard — one application per email per template
        const existing = await this.inviteRepo.findOne({
            where: { template_id: templateId, email: normalizedEmail },
        });

        if (existing) {
            let verification: any = undefined;
            try {
                const applicant = await this.userRepo.findOne({ where: { user_id: userId } });
                const osintResult = await this.osintIntakeService.ingestCandidateFromSubmission({
                    candidateEmail: normalizedEmail,
                    candidateName: applicant?.full_name,
                    jobDescription: template.job_requirement_text || template.template_name,
                    resume,
                });
                if (osintResult?.verification) {
                    verification = osintResult.verification;
                } else if (osintResult?.result && (osintResult.result as any)?.verification) {
                    verification = (osintResult.result as any).verification;
                }
            } catch (err: any) {
                console.warn(`[DocumentRequest] OSINT re-run failed: ${err?.message}`);
            }
            return {
                invite_id: existing.invite_id,
                invite_token: existing.invite_token,
                already_applied: true,
                ...(verification ? { verification } : {}),
            };
        }

        const invite = await this.inviteRepo.save(
            this.inviteRepo.create({
                template_id: templateId,
                email: normalizedEmail,
                status: 'PENDING',
            }),
        );

        const applicant = await this.userRepo.findOne({ where: { user_id: userId } });
        let verification: any = undefined;
        try {
            const osintResult = await this.osintIntakeService.ingestCandidateFromSubmission({
                candidateEmail: normalizedEmail,
                candidateName: applicant?.full_name,
                jobDescription: template.job_requirement_text
                    || this.getGlobalTemplateItems(template.items ?? []).map((i) => i.doc_type).join('\n'),
                resume,
            });
            if (osintResult?.verification) {
                verification = osintResult.verification;
            } else if (osintResult?.result && (osintResult.result as any)?.verification) {
                verification = (osintResult.result as any).verification;
            }
        } catch (err: any) {
            console.warn(`[DocumentRequest] OSINT intake failed for ${normalizedEmail}: ${err?.message || err}`);
        }

        return {
            invite_id: invite.invite_id,
            invite_token: invite.invite_token,
            already_applied: false,
            ...(verification ? { verification } : {}),
        };
    }

    // ─── Helpers ──────────────────────────────────────────────────────────────

    private getGlobalTemplateItems(items: DocumentRequestItem[]) {
        return (items ?? []).filter((item) => !item.requested_for_invite_id);
    }

    private getItemsForInvite(items: DocumentRequestItem[], inviteId: string) {
        return (items ?? []).filter(
            (item) => !item.requested_for_invite_id || item.requested_for_invite_id === inviteId,
        );
    }

    private async countItemsForInvite(templateId: string, inviteId: string) {
        return this.itemRepo
            .createQueryBuilder('item')
            .where('item.template_id = :templateId', { templateId })
            .andWhere('(item.requested_for_invite_id IS NULL OR item.requested_for_invite_id = :inviteId)', { inviteId })
            .getCount();
    }

    private async createAiFollowUpDocumentRequests(
        invite: DocumentRequestInvite,
        report: VerificationAgentReport,
    ): Promise<AiDocumentRequestResult> {
        const unmet = (report.requirements ?? [])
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
        const existingRequirementKeys = new Set(
            existing
                .map((item) => item.requested_requirement?.trim().toLowerCase())
                .filter((value): value is string => !!value),
        );

        const newItems = unmet
            .filter((result) => !existingRequirementKeys.has(result.requirement.trim().toLowerCase()))
            .map((result) =>
                this.itemRepo.create({
                    template_id: invite.template_id,
                    requested_for_invite_id: invite.invite_id,
                    source: 'AI_FOLLOW_UP',
                    requested_requirement: result.requirement,
                    doc_type: this.buildFollowUpDocType(result.requirement),
                }),
            );

        const savedItems = newItems.length ? await this.itemRepo.save(newItems) : [];
        const requestedItems = [...existing, ...savedItems].filter((item) => item.requested_requirement);

        if (!savedItems.length) {
            return {
                status: 'ALREADY_REQUESTED',
                requested_docs: requestedItems.map((item) => ({
                    item_id: item.item_id,
                    doc_type: item.doc_type,
                    requirement: item.requested_requirement!,
                })),
                emails_sent: 0,
            };
        }

        const emailSent = await this.emailService.sendInviteEmail({
            to: invite.email,
            templateName: `${invite.template?.template_name ?? 'Application'} - additional evidence needed`,
            requiredDocs: savedItems.map((item) => item.doc_type),
            inviteToken: invite.invite_token,
        });

        return {
            status: emailSent ? 'REQUESTED' : 'EMAIL_FAILED',
            requested_docs: savedItems.map((item) => ({
                item_id: item.item_id,
                doc_type: item.doc_type,
                requirement: item.requested_requirement!,
            })),
            emails_sent: emailSent ? 1 : 0,
            reason: report.escalation_reason,
        };
    }

    private buildFollowUpDocType(requirement: string): string {
        const normalized = requirement.replace(/\s+/g, ' ').trim();
        const lower = normalized.toLowerCase();
        let prefix = 'Supporting evidence';

        if (/degree|education|university|college|transcript|diploma/.test(lower)) {
            prefix = 'Education proof';
        } else if (/experience|worked|employment|employer|company|role|job/.test(lower)) {
            prefix = 'Employment proof';
        } else if (/certification|certificate|license|licence/.test(lower)) {
            prefix = 'Certification proof';
        } else if (/identity|id|background/.test(lower)) {
            prefix = 'Identity/background proof';
        }

        const suffix = normalized.length > 140 ? `${normalized.slice(0, 137)}...` : normalized;
        return `${prefix}: ${suffix}`;
    }

    private async _assertOrgOwns(templateId: string, orgUserId: string) {
        const t = await this.templateRepo.findOne({ where: { template_id: templateId } });
        if (!t) throw new NotFoundException('Template not found');
        if (t.org_user_id !== orgUserId) {
            throw new ForbiddenException('You do not own this template');
        }
        return t;
    }

    private async accessDirectShareSession(accessToken: string, accessKey: string, appUrl?: string) {
        const payload = this.verifyDirectShareToken(accessToken);

        const nowMs = Date.now();
        const expiresAtMs = new Date(payload.expires_at).getTime();
        if (Number.isNaN(expiresAtMs) || nowMs > expiresAtMs) {
            throw new ForbiddenException('Share session has expired');
        }

        if (!this.compareAccessKey(accessKey.trim(), payload.access_key_hash)) {
            throw new UnauthorizedException('Invalid access key');
        }

        const assets = await this.assetRepo.find({ where: { asset_id: In(payload.asset_ids) } });
        if (assets.length !== payload.asset_ids.length) {
            throw new NotFoundException('One or more shared documents are no longer available');
        }

        const assetMap = new Map(assets.map((asset) => [asset.asset_id, asset]));
        const orderedAssets = payload.asset_ids.map((assetId) => assetMap.get(assetId)!);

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
                    throw new NotFoundException('A shared document link is no longer available');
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

    private createSignedDirectShareToken(payload: DirectShareTokenPayload): string {
        const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
        const signature = createHmac('sha256', this.directShareSecret)
            .update(encodedPayload)
            .digest('base64url');
        return `${encodedPayload}.${signature}`;
    }

    private verifyDirectShareToken(token: string): DirectShareTokenPayload {
        const [encodedPayload, signature] = token.split('.');
        if (!encodedPayload || !signature) {
            throw new NotFoundException('Share session not found');
        }

        const expectedSignature = createHmac('sha256', this.directShareSecret)
            .update(encodedPayload)
            .digest('base64url');
        const expectedBuffer = Buffer.from(expectedSignature, 'utf8');
        const signatureBuffer = Buffer.from(signature, 'utf8');

        if (
            expectedBuffer.length !== signatureBuffer.length ||
            !timingSafeEqual(expectedBuffer, signatureBuffer)
        ) {
            throw new NotFoundException('Share session not found');
        }

        let parsed: unknown;
        try {
            parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as unknown;
        } catch {
            throw new NotFoundException('Share session not found');
        }

        if (!parsed || typeof parsed !== 'object') {
            throw new NotFoundException('Share session not found');
        }

        const payload = parsed as Partial<DirectShareTokenPayload>;
        const hasInvalidShape =
            payload.version !== 1 ||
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
            throw new NotFoundException('Share session not found');
        }

        return payload as DirectShareTokenPayload;
    }

    private normalizeRecipientEmails(recipientEmails?: string[]): string[] {
        if (!recipientEmails?.length) {
            return [];
        }

        const deduped = [...new Set(recipientEmails.map((email) => email.trim().toLowerCase()).filter(Boolean))];
        const invalid = deduped.find((email) => !this.isValidEmail(email));
        if (invalid) {
            throw new BadRequestException(`Invalid recipient email: ${invalid}`);
        }

        return deduped;
    }

    private isValidEmail(value: string): boolean {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    }

    private async resolveWalletAddress(userId: string, walletAddressFromJwt?: string): Promise<string> {
        const fromJwt = walletAddressFromJwt?.trim();
        if (fromJwt) {
            return fromJwt.toLowerCase();
        }

        const user = await this.userRepo.findOne({ where: { user_id: userId } });
        const walletAddress = user?.wallet_address?.trim();
        if (!walletAddress) {
            throw new BadRequestException('Wallet address is required to share verified documents');
        }

        return walletAddress.toLowerCase();
    }

    private isVerifiedAsset(asset: Asset): boolean {
        return !!asset.content_hash && /^0x[a-fA-F0-9]{64}$/.test(asset.content_hash);
    }

    private normalizeShareSessionMinutes(value?: number): number {
        if (value === undefined || value === null) {
            return this.defaultShareSessionMinutes;
        }
        if (!Number.isInteger(value) || value <= 0) {
            throw new BadRequestException('expires_in_minutes must be a positive integer');
        }
        return Math.min(value, this.maxShareSessionMinutes);
    }

    private resolveAppBaseUrl(appUrl?: string): string {
        const configuredFrontend = process.env.FRONTEND_URL?.trim();
        const fallback = process.env.APP_URL?.trim() || 'http://localhost:5173';
        const candidate = appUrl?.trim();
        return (configuredFrontend || candidate || fallback).replace(/\/+$/, '');
    }

    private generateAccessKey(): string {
        return randomBytes(18).toString('base64url');
    }

    private hashAccessKey(accessKey: string): string {
        return createHash('sha256').update(accessKey).digest('hex');
    }

    private compareAccessKey(providedAccessKey: string, storedHash: string): boolean {
        const providedHash = this.hashAccessKey(providedAccessKey);
        const providedBuffer = Buffer.from(providedHash, 'utf8');
        const storedBuffer = Buffer.from(storedHash, 'utf8');

        if (providedBuffer.length !== storedBuffer.length) {
            return false;
        }

        return timingSafeEqual(providedBuffer, storedBuffer);
    }

    private buildShareProofCommitmentHash(payload: Record<string, unknown>): string {
        return `0x${createHash('sha256').update(JSON.stringify(payload)).digest('hex')}`;
    }

    private async ensureAssetShareToken(asset: Asset): Promise<string> {
        if (asset.share_token) {
            return asset.share_token;
        }

        let token = randomBytes(32).toString('hex');
        for (let attempt = 0; attempt < 5; attempt += 1) {
            const existing = await this.assetRepo.findOne({ where: { share_token: token } });
            if (!existing) {
                asset.share_token = token;
                await this.assetRepo.save(asset);
                return token;
            }
            token = randomBytes(32).toString('hex');
        }

        throw new ConflictException('Failed to generate a unique share token');
    }

    private async updateInviteProgress(inviteId: string, totalItems: number) {
        const submittedCount = await this.submissionRepo.count({ where: { invite_id: inviteId } });

        let status: DocumentRequestInvite['status'] = 'PENDING';
        if (totalItems > 0 && submittedCount >= totalItems) {
            status = 'FULFILLED';
        } else if (submittedCount > 0) {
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
}