import { VerificationAgentService } from './verification-agent.service';
import { EscalationService } from './escalation.service';
export declare class VerificationAgentController {
    private readonly agentService;
    private readonly escalationService;
    constructor(agentService: VerificationAgentService, escalationService: EscalationService);
    analyzeByEmail(body: {
        candidate_email: string;
        requirements: string;
    }): Promise<import("./verification-agent.service").VerificationAgentReport | {
        error: string;
    }>;
    escalate(body: {
        candidate_email: string;
        requirements: string;
        report: any;
    }): Promise<{
        error: string;
        ok?: undefined;
    } | {
        ok: boolean;
        error?: undefined;
    }>;
    analyzeById(id: string): Promise<import("./verification-agent.service").VerificationAgentReportById>;
    getCandidateEmails(): Promise<string[]>;
    listEscalations(email?: string): Promise<import("./escalation.entity").Escalation[]>;
    escalationCount(): Promise<{
        count: number;
    }>;
    resolveEscalation(id: string, body: {
        note: string;
    }): Promise<{
        ok: boolean;
    }>;
}
