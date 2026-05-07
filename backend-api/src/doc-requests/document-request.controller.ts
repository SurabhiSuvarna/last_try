import {
    Body,
    Req,
    Controller,
    Get,
    Param,
    Post,
    Request,
    UseGuards,
    BadRequestException,
    UploadedFile,
    UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { Request as ExpressRequest } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DocumentRequestService } from './document-request.service';
import {
    CreateTemplateDto,
    AddItemsDto,
    CreateInvitesDto,
    SubmitDocumentDto,
    CreateShareSessionDto,
    RecordShareProofDto,
    CreateDirectShareSessionDto,
} from './dto/doc-request.dto';

interface JwtUser {
    user_id: string;
    email: string;
    role: string;
    wallet?: string;
}

@Controller('doc-requests')
@UseGuards(JwtAuthGuard)
export class DocumentRequestController {
    constructor(private readonly docRequestService: DocumentRequestService) { }

    // ─── Org: Step 1 — Create Template ───────────────────────────────────────
    @Post('templates')
    createTemplate(
        @Request() req: ExpressRequest & { user: JwtUser },
        @Body() body: CreateTemplateDto,
    ) {
        return this.docRequestService.createTemplate(req.user.user_id, body);
    }

    // ─── Org: List All Templates ──────────────────────────────────────────────
    @Get('templates')
    listTemplates(@Request() req: ExpressRequest & { user: JwtUser }) {
        return this.docRequestService.listTemplates(req.user.user_id);
    }

    // ─── Org: Template Detail — invites + per-item submissions ────────────────
    @Get('templates/:id')
    getTemplateDetail(
        @Request() req: ExpressRequest & { user: JwtUser },
        @Param('id') templateId: string,
    ) {
        return this.docRequestService.getTemplateDetail(templateId, req.user.user_id);
    }

    // ─── Org: Run verifier + OSINT intake for a public-listing applicant ─────
    @Post('templates/:templateId/invites/:inviteId/intelligence')
    analyzeInviteIntelligence(
        @Request() req: ExpressRequest & { user: JwtUser },
        @Param('templateId') templateId: string,
        @Param('inviteId') inviteId: string,
    ) {
        return this.docRequestService.analyzeInviteIntelligence(templateId, inviteId, req.user.user_id);
    }

    // ─── Org: Step 2 — Add Required Document Items ────────────────────────────
    @Post('templates/:id/items')
    addItems(
        @Request() req: ExpressRequest & { user: JwtUser },
        @Param('id') templateId: string,
        @Body() body: AddItemsDto,
    ) {
        return this.docRequestService.addItems(templateId, req.user.user_id, body);
    }

    // ─── Org: Step 3 — Upload Email List → Create Invites ────────────────────
    @Post('templates/:id/invites')
    createInvites(
        @Request() req: ExpressRequest & { user: JwtUser },
        @Param('id') templateId: string,
        @Body() body: CreateInvitesDto,
    ) {
        // Inject dynamic frontend URL from the request origin
        const appUrl = req.headers.origin ? String(req.headers.origin) : undefined;
        return this.docRequestService.createInvites(templateId, req.user.user_id, { ...body, appUrl });
    }

    // ─── User: Self-apply to a public posting (one per account) ──────────────
    @Post('templates/:id/self-apply')
@UseInterceptors(FileInterceptor('resume', {
    storage: memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
}))
selfApply(
    @Request() req: ExpressRequest & { user: JwtUser },
    @Param('id') templateId: string,
    @UploadedFile() resume?: Express.Multer.File,
) {
    if (!req.user.email) throw new BadRequestException('User email not found in token');
    return this.docRequestService.selfApply(templateId, req.user.user_id, req.user.email, resume);
}

    // ─── User: List My Pending/Partial Invites ────────────────────────────────
    @Get('invites/me')
    listMyInvites(@Request() req: ExpressRequest & { user: JwtUser }) {
        if (!req.user.email) throw new BadRequestException('User email not found in token');
        return this.docRequestService.listMyInvites(req.user.email);
    }

    // ─── User: Submit a Document for One Item ────────────────────────────────
    @Post('invites/:id/submit')
    submitDocument(
        @Request() req: ExpressRequest & { user: JwtUser },
        @Param('id') inviteId: string,
        @Body() body: SubmitDocumentDto,
    ) {
        if (!req.user.email) throw new BadRequestException('User email not found in token');
        return this.docRequestService.submitDocument(inviteId, req.user.email, body);
    }

    // ─── User: List verified vault assets eligible for invite sharing ─────────
    @Get('invites/:id/verified-assets')
    listVerifiedAssetsForInvite(
        @Request() req: ExpressRequest & { user: JwtUser },
        @Param('id') inviteId: string,
    ) {
        if (!req.user.email) throw new BadRequestException('User email not found in token');
        return this.docRequestService.listVerifiedAssetsForInvite({
            inviteId,
            userId: req.user.user_id,
            userEmail: req.user.email,
            walletAddress: req.user.wallet,
        });
    }

    // ─── User: List verified vault assets for direct temporary sharing ─────────
    @Get('user-share/assets')
    listVerifiedAssetsForUserShare(
        @Request() req: ExpressRequest & { user: JwtUser },
    ) {
        return this.docRequestService.listVerifiedAssetsForUserShare({
            userId: req.user.user_id,
            walletAddress: req.user.wallet,
        });
    }

    // ─── User: Create direct temporary share link/key with optional email ─────
    @Post('user-share/sessions')
    createDirectShareSession(
        @Req() req: ExpressRequest & { user: JwtUser },
        @Body() body: CreateDirectShareSessionDto,
    ) {
        if (!req.user.email) throw new BadRequestException('User email not found in token');
        const appUrl = req.headers.origin ? String(req.headers.origin) : undefined;
        return this.docRequestService.createDirectShareSession({
            userId: req.user.user_id,
            userEmail: req.user.email,
            walletAddress: req.user.wallet,
            appUrl,
            dto: body,
        });
    }

    // ─── User: Create temporary multi-document share session ──────────────────
    @Post('invites/:id/share-session')
    createShareSession(
        @Req() req: ExpressRequest & { user: JwtUser },
        @Param('id') inviteId: string,
        @Body() body: CreateShareSessionDto,
    ) {
        if (!req.user.email) throw new BadRequestException('User email not found in token');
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

    // ─── User: Record blockchain proof for share session ──────────────────────
    @Post('share-sessions/:id/proof')
    recordShareProof(
        @Request() req: ExpressRequest & { user: JwtUser },
        @Param('id') sessionId: string,
        @Body() body: RecordShareProofDto,
    ) {
        if (!req.user.email) throw new BadRequestException('User email not found in token');
        return this.docRequestService.recordShareSessionProof({
            sessionId,
            userId: req.user.user_id,
            userEmail: req.user.email,
            dto: body,
        });
    }
}
