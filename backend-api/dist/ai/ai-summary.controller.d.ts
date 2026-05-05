import { AiSummaryService } from "./ai-summary.service";
export declare class AiSummaryController {
    private readonly service;
    constructor(service: AiSummaryService);
    testCertificates(email?: string, wallet?: string): Promise<import("../certificates/certificate.entity").Certificate[]>;
    orgInsights(): Promise<{
        email: string;
        full_name: string | null;
        summary: string;
        status: string;
        certificate_count: number;
        updated_at: Date;
    }[]>;
    get(email?: string, wallet?: string): Promise<{
        summary: string | null;
        email: string | undefined;
        wallet_address: string | undefined;
    }>;
    save(body: {
        email?: string;
        wallet_address?: string;
        summary: string;
    }): Promise<import("./ai-summary.entity").AiSummary>;
    generate(body: {
        email?: string;
        wallet?: string;
    }): Promise<import("./ai-summary.entity").AiSummary | {
        summary: string;
    }>;
}
