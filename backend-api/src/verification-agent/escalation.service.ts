import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Escalation } from './escalation.entity';
import { VerificationAgentReport } from './verification-agent.service';

@Injectable()
export class EscalationService {
  constructor(
    @InjectRepository(Escalation)
    private readonly repo: Repository<Escalation>,
  ) {}

  async saveIfNeeded(requirements: string, report: VerificationAgentReport): Promise<void> {
    if (!report.escalate_to_human) return;
    await this.repo.save(this.repo.create({
      candidate_email: report.candidate_email,
      requirements,
      escalation_reason: report.escalation_reason ?? '',
      report: report as unknown as object,
      status: 'PENDING',
    }));
  }

  /** All PENDING escalations — used by the escalation queue page */
  async listPending() {
    return this.repo.find({
      where: { status: 'PENDING' },
      order: { created_at: 'DESC' },
    });
  }

  /**
   * All escalations for a specific candidate email (pending + resolved).
   * Used by the verification agent right panel to restore state on refresh.
   */
  async listByCandidateEmail(email: string) {
    return this.repo.find({
      where: { candidate_email: email },
      order: { created_at: 'DESC' },
    });
  }

  /** All escalations regardless of status — used for history views */
  async listAll() {
    return this.repo.find({ order: { created_at: 'DESC' } });
  }

  async resolve(id: string, note: string) {
    await this.repo.update(id, { status: 'RESOLVED', resolution_note: note });
    return { ok: true };
  }

  async countPending(): Promise<number> {
    return this.repo.count({ where: { status: 'PENDING' } });
  }
}