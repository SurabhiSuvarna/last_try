import { Controller, Post, Get, Param, Body, Query } from '@nestjs/common';
import { VerificationAgentService } from './verification-agent.service';
import { EscalationService } from './escalation.service';

@Controller('verification-agent')
export class VerificationAgentController {
  constructor(
    private readonly agentService: VerificationAgentService,
    private readonly escalationService: EscalationService,
  ) {}

  /** POST /verification-agent/analyze */
  @Post('analyze')
  async analyzeByEmail(
    @Body() body: { candidate_email: string; requirements: string },
  ) {
    if (!body.candidate_email || !body.requirements) {
      return { error: 'candidate_email and requirements are required' };
    }
    return this.agentService.analyzeByEmail(body.candidate_email, body.requirements);
  }

  /** POST /verification-agent/escalate */
  @Post('escalate')
  async escalate(
    @Body() body: { candidate_email: string; requirements: string; report: any },
  ) {
    if (!body.candidate_email || !body.requirements || !body.report) {
      return { error: 'candidate_email, requirements and report are required' };
    }
    await this.escalationService.saveIfNeeded(body.requirements, body.report);
    return { ok: true };
  }

  /** POST /verification-agent/:id/analyze  (legacy) */
  @Post(':id/analyze')
  async analyzeById(@Param('id') id: string) {
    return this.agentService.analyzeById(id);
  }

  /** GET /verification-agent/candidates */
  @Get('candidates')
  async getCandidateEmails() {
    return this.agentService.getCandidateEmails();
  }

  /**
   * GET /verification-agent/escalations
   * Optional ?email=xxx to get escalations for a specific candidate (pending + resolved).
   * Without the param, returns all PENDING (used by the escalation queue page).
   */
  @Get('escalations')
  async listEscalations(@Query('email') email?: string) {
    if (email) {
      return this.escalationService.listByCandidateEmail(email);
    }
    return this.escalationService.listPending();
  }

  /** GET /verification-agent/escalations/count */
  @Get('escalations/count')
  async escalationCount() {
    return { count: await this.escalationService.countPending() };
  }

  /** POST /verification-agent/escalations/:id/resolve */
  @Post('escalations/:id/resolve')
  async resolveEscalation(
    @Param('id') id: string,
    @Body() body: { note: string },
  ) {
    return this.escalationService.resolve(id, body.note ?? '');
  }
}