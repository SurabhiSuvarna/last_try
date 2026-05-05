export interface PresentationSignal {
    label: string;
    status: "verified" | "unverified";
    severity: "critical" | "moderate" | "info";
    color: "green" | "yellow" | "red";
}
export interface CertificateRelevance {
    title: string;
    relevance_score: number;
    market_demand: "high" | "medium" | "low";
    reason: string;
}
export interface MarketInsight {
    certificate_relevance: CertificateRelevance[];
    suited_roles: string[];
    missing_trending_skills: string[];
    market_positioning: string;
}
export interface PresentationResult {
    highlights: string[];
    suppressed: string[];
    signals: PresentationSignal[];
    severity: "success" | "warning" | "critical";
    primary_message: string;
    market_insight?: MarketInsight | null;
}
export declare class PresentationAgentService {
    present(metadata: any): Promise<PresentationResult>;
    getMarketInsight(certificates: Array<{
        title: string;
        type?: string;
        description?: string;
        issuer?: string;
        category?: string;
    }>): Promise<MarketInsight | null>;
}
