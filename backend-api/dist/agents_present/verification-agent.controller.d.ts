import { CertificateAggregationService } from "./certificate-aggregation.service";
import { ValidationDiscoveryService } from "./validation-discovery.service";
import { PresentationAgentService } from "./presentation-agent.service";
import { ExplanationAgentService } from "./explanation-agent.service";
export declare class VerificationAgentController {
    private readonly aggregation;
    private readonly validationDiscovery;
    private readonly presentationAgent;
    private readonly explanationAgent;
    constructor(aggregation: CertificateAggregationService, validationDiscovery: ValidationDiscoveryService, presentationAgent: PresentationAgentService, explanationAgent: ExplanationAgentService);
    analyze(id: string): Promise<{
        certificate_id: string;
        title: string;
        issuer: null;
        recipient: null;
        type: string;
        required_validations: never[];
        highlights: never[];
        suppressed: string[];
        signals: {
            label: string;
            status: string;
            severity: string;
            color: string;
        }[];
        severity: string;
        primary_message: string;
        explanation: {
            trust_score: number;
            verdict: string;
            explanation: string;
            severity: string;
            primary_message: string;
        };
    } | {
        certificate_id: string;
        title: unknown;
        issuer: unknown;
        recipient: unknown;
        type: any;
        required_validations: any;
        highlights: string[];
        suppressed: string[];
        signals: import("./presentation-agent.service").PresentationSignal[];
        severity: "critical" | "success" | "warning";
        primary_message: string;
        explanation: {
            trust_score: number;
            verdict: string;
            explanation: string;
            primary_message: string;
            severity: "critical" | "success" | "warning";
        };
    }>;
    getMarketInsight(body: {
        certificates: Array<{
            title: string;
            type?: string;
        }>;
    }): Promise<{
        market_insight: import("./presentation-agent.service").MarketInsight | null;
    }>;
}
