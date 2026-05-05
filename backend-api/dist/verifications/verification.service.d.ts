import { Repository } from 'typeorm';
import { Verification } from './verification.entity';
import { CreateVerificationDto } from './dto/create-verification.dto';
import { MailerService } from '../certificate-requests/mailer.service';
export declare class VerificationService {
    private readonly repo;
    private readonly mailer;
    constructor(repo: Repository<Verification>, mailer: MailerService);
    create(dto: CreateVerificationDto): Promise<Verification>;
    listByIssuerEmail(issuerEmail: string): Promise<Verification[]>;
    listByRequesterEmail(requesterEmail: string): Promise<Verification[]>;
    updateStatus(id: string, status: 'SENT' | 'PENDING' | 'VERIFIED' | 'REJECTED'): Promise<Verification | null>;
    markViewed(id: string): Promise<Verification | null>;
    remove(id: string): Promise<boolean>;
    remind(id: string): Promise<boolean>;
}
