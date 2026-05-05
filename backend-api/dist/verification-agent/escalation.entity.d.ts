export declare class Escalation {
    id: string;
    candidate_email: string;
    requirements: string;
    escalation_reason: string;
    report: object;
    status: 'PENDING' | 'RESOLVED' | 'ASSIGNED';
    assigned_to: string;
    resolution_note: string;
    created_at: Date;
}
