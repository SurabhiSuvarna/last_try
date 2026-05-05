import { Asset } from '../assets/asset.entity';
import { IpfsService } from '../ipfs/ipfs.service';
export interface OsintIntakeResult {
    status: 'SKIPPED' | 'SUBMITTED' | 'UNAVAILABLE' | 'FAILED';
    reason?: string;
    endpoint?: string;
    mode?: 'resume' | 'name_email' | 'name_only' | 'email_only';
    result?: unknown;
}
interface IngestCandidateParams {
    candidateEmail?: string | null;
    candidateName?: string | null;
    asset?: Asset | null;
    itemDocType?: string | null;
}
export declare class OsintIntakeService {
    private readonly ipfsService;
    private readonly logger;
    private readonly baseUrl;
    constructor(ipfsService: IpfsService);
    ingestCandidateFromSubmission(params: IngestCandidateParams): Promise<OsintIntakeResult>;
    private resolveMode;
    private looksLikeResume;
    private resolvePlainAssetBuffer;
    private decryptAssetBuffer;
    private resolveFilename;
    private resolveContentType;
}
export {};
