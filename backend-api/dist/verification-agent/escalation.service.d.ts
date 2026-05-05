import { Repository } from 'typeorm';
import { Escalation } from './escalation.entity';
import { VerificationAgentReport } from './verification-agent.service';
export declare class EscalationService {
    private readonly repo;
    constructor(repo: Repository<Escalation>);
    saveIfNeeded(requirements: string, report: VerificationAgentReport): Promise<void>;
    listPending(): Promise<Escalation[]>;
    listByCandidateEmail(email: string): Promise<Escalation[]>;
    listAll(): Promise<Escalation[]>;
    resolve(id: string, note: string): Promise<{
        ok: boolean;
    }>;
    countPending(): Promise<number>;
}
