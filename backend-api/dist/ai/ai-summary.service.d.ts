import { Repository } from "typeorm";
import { AiSummary } from "./ai-summary.entity";
import { Certificate } from "../certificates/certificate.entity";
import { User } from "../users/user.entity";
export declare class AiSummaryService {
    private readonly repo;
    private readonly certRepo;
    private readonly userRepo;
    constructor(repo: Repository<AiSummary>, certRepo: Repository<Certificate>, userRepo: Repository<User>);
    getByEmailOrWallet(email?: string, wallet?: string): Promise<AiSummary | null>;
    saveSummary(params: {
        email?: string;
        wallet_address?: string;
        summary: string;
        certificate_count?: number;
    }): Promise<AiSummary>;
    getCertificates(email?: string, wallet?: string): Promise<Certificate[]>;
    getOrganizationInsights(): Promise<{
        email: string;
        full_name: string | null;
        summary: string;
        status: string;
        certificate_count: number;
        updated_at: Date;
    }[]>;
    extractCertificateMetadata(text: string): Promise<any>;
    generateSummaryFromCertificates(email?: string, wallet?: string): Promise<string>;
}
