import { Repository } from 'typeorm';
import { Asset } from '../assets/asset.entity';
import { User } from '../users/user.entity';
import { IpfsService } from '../ipfs/ipfs.service';
import { Certificate } from '../certificates/certificate.entity';
import { ExtractService } from '../extract/extract.service';
import { DocMetadata } from '../doc-metadata/doc-metadata.entity';
import { AiSummary } from '../ai/ai-summary.entity';
export interface RequirementResult {
    requirement: string;
    status: 'FULFILLED' | 'NEEDS_REVIEW' | 'NO_PROOF';
    confidence: number;
    reasoning: string;
    evidence?: string;
}
export interface VerificationAgentReport {
    candidate_email: string;
    documents_analyzed: number;
    overall_status: 'FULFILLED' | 'PARTIALLY_FULFILLED' | 'NEEDS_REVIEW' | 'INSUFFICIENT';
    overall_confidence: number;
    requirements: RequirementResult[];
    summary: string;
    escalate_to_human: boolean;
    escalation_reason?: string;
    analyzed_at: string;
}
export interface VerificationAgentReportById extends VerificationAgentReport {
    verification_id: string;
}
export declare class VerificationAgentService {
    private readonly assetRepo;
    private readonly userRepo;
    private readonly certRepo;
    private readonly docMetaRepo;
    private readonly aiSummaryRepo;
    private readonly ipfsService;
    private readonly extractService;
    private readonly groq;
    constructor(assetRepo: Repository<Asset>, userRepo: Repository<User>, certRepo: Repository<Certificate>, docMetaRepo: Repository<DocMetadata>, aiSummaryRepo: Repository<AiSummary>, ipfsService: IpfsService, extractService: ExtractService);
    getCandidateEmails(): Promise<string[]>;
    analyzeByEmail(candidateEmail: string, requirementsText: string): Promise<VerificationAgentReport>;
    analyzeAssets(candidateEmail: string, requirementsText: string, assets: Asset[]): Promise<VerificationAgentReport>;
    analyzeById(verificationId: string): Promise<VerificationAgentReportById>;
    private resolveFromAiSummary;
    private resolveMetadata;
    private persistDocMetadata;
    private extractSkillsFromText;
    private fetchAllAssetsForEmail;
    private parseRequirements;
    private evaluateRequirements;
    private evaluateSingleRequirement;
    private buildReport;
    private insufficientReport;
    private detectMime;
}
