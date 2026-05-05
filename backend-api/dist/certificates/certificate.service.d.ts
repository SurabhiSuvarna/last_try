import { Repository } from 'typeorm';
import { Certificate } from './certificate.entity';
export interface CreateCertificateDto {
    asset_id?: string | null;
    metadata: Record<string, unknown>;
}
export declare class CertificateService {
    private readonly certificateRepository;
    constructor(certificateRepository: Repository<Certificate>);
    findByAssetId(asset_id: string): Promise<Certificate | null>;
    update(id: string, data: {
        metadata: Record<string, unknown>;
    }): Promise<Certificate>;
    create(dto: CreateCertificateDto): Promise<Certificate>;
}
