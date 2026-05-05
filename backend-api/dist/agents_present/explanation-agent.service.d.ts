import { PresentationResult } from "./presentation-agent.service";
export declare class ExplanationAgentService {
    explain(metadata: any, presentation: PresentationResult): Promise<{
        trust_score: number;
        verdict: string;
        explanation: string;
        primary_message: string;
        severity: "critical" | "success" | "warning";
    }>;
}
