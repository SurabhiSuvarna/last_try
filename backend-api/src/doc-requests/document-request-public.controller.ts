import {
    Body,
    Controller,
    Get,
    Param,
    NotFoundException,
    Post,
    Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { DocumentRequestService } from './document-request.service';
import { AccessShareSessionDto } from './dto/doc-request.dto';


/**
 * Public (no JWT) controller for invite previews.
 * Users clicking email links land on `/request/:token` on the frontend,
 * which calls this endpoint to display request details before auth.
 */
@Controller('doc-requests/public')
export class DocumentRequestPublicController {
    constructor(private readonly docRequestService: DocumentRequestService) { }

    @Get('invite/:token')
    async previewInvite(@Param('token') token: string) {
        const invite = await this.docRequestService.getInviteByToken(token);
        if (!invite) throw new NotFoundException('Invalid invite token');

        const items = invite.template?.items ?? [];
        const submissions = invite.submissions ?? [];
        const submittedItemIds = new Set(submissions.map((s) => s.item_id));

        return {
            invite_token: invite.invite_token,
            template_name: invite.template?.template_name ?? 'Document Request',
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

    // ─── Public: Get template info for the self-apply posting page ────────────
    @Get('postings')
    async listPublicPostings() {
        return this.docRequestService.listPublicPostings();
    }

    @Get('posting/:templateId')
    async getTemplatePosting(@Param('templateId') templateId: string) {
        const data = await this.docRequestService.getTemplatePosting(templateId);
        if (!data) throw new NotFoundException('Posting not found');
        return data;
    }

    @Post('share-session/:token/access')
    accessShareSession(
        @Req() req: Request,
        @Param('token') token: string,
        @Body() body: AccessShareSessionDto,
    ) {
        const appUrl = req.headers.origin ? String(req.headers.origin) : undefined;
        return this.docRequestService.accessShareSession(token, body.access_key, appUrl);
    }
}
