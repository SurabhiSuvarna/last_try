import { Repository } from 'typeorm';
import { CertificateRequest } from './certificate-request.entity';
import { CreateRequestDto } from './dto/create-request.dto';
import { MailerService } from './mailer.service';
import { User } from '../users/user.entity';
export declare class CertificateRequestService {
    private readonly reqRepo;
    private readonly userRepo;
    private readonly mailer;
    constructor(reqRepo: Repository<CertificateRequest>, userRepo: Repository<User>, mailer: MailerService);
    create(dto: CreateRequestDto): Promise<CertificateRequest>;
    listByIssuerEmail(issuerEmail: string): Promise<CertificateRequest[]>;
    listByRequesterEmail(requesterEmail: string): Promise<CertificateRequest[]>;
    update(requestId: string, data: Partial<{
        status: 'PENDING' | 'APPROVED' | 'REJECTED';
        description: string;
    }>): Promise<CertificateRequest | null>;
    remove(requestId: string): Promise<boolean>;
}
