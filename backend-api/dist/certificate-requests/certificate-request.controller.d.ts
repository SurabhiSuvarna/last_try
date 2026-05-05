import { Repository } from 'typeorm';
import { CertificateRequestService } from './certificate-request.service';
import { CreateRequestDto } from './dto/create-request.dto';
import { User } from '../users/user.entity';
export declare class CertificateRequestController {
    private readonly service;
    private readonly userRepo;
    constructor(service: CertificateRequestService, userRepo: Repository<User>);
    getHolderWallet(email: string): Promise<{
        wallet_address: string | null;
    }>;
    create(dto: CreateRequestDto): Promise<import("./certificate-request.entity").CertificateRequest>;
    list(issuerEmail?: string, requesterEmail?: string): Promise<import("./certificate-request.entity").CertificateRequest[]>;
    update(id: string, body: Partial<{
        status: 'PENDING' | 'APPROVED' | 'REJECTED';
        description: string;
    }>): Promise<import("./certificate-request.entity").CertificateRequest>;
    remove(id: string): Promise<{
        deleted: boolean;
    }>;
}
