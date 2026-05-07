import { Asset } from '../assets/asset.entity';
import { IpfsService } from '../ipfs/ipfs.service';
export interface JdClaim {
    claim_type: string;
    value: string;
    verified: boolean;
    status: string;
    source: string;
    matched_by?: string;
}
export interface JdVerification {
    total_claims: number;
    verified: number;
    unverified: number;
    trust_score: number | null;
    verdict: string;
    claims: JdClaim[];
}
export interface OsintVerificationResult {
    resume_claims: {
        employers: string[];
        skills: string[];
        education: string[];
    };
    requirements: string[];
    verification: JdVerification;
}
export interface OsintIntakeResult {
    status: 'SKIPPED' | 'SUBMITTED' | 'UNAVAILABLE' | 'FAILED';
    reason?: string;
    endpoint?: string;
    mode?: 'resume' | 'name_email' | 'name_only' | 'email_only';
    result?: unknown;
    verification?: OsintVerificationResult;
}
interface IngestCandidateParams {
    candidateEmail?: string | null;
    candidateName?: string | null;
    asset?: Asset | null;
    itemDocType?: string | null;
    jobDescription?: string | null;
    resume?: Express.Multer.File | null;
}
export declare class OsintIntakeService {
    private readonly ipfsService;
    private readonly logger;
    private readonly baseUrl;
    constructor(ipfsService: IpfsService);
    ingestCandidateFromSubmission(params: IngestCandidateParams): Promise<OsintIntakeResult>;
    private runJdVerification;
    private extractRequirementsFromJd;
    private extractOsintSkills;
    private extractTechFromText;
    private extractSkillsFromResumeBuffer;
    private isFuzzyMatch;
    private resolveMode;
    private looksLikeResume;
    private resolvePlainAssetBuffer;
    private decryptAssetBuffer;
    private resolveFilename;
    private resolveContentType;
}
export {};
