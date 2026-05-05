import { VerificationService } from './verification.service';
import { CreateVerificationDto } from './dto/create-verification.dto';
export declare class VerificationController {
    private readonly service;
    constructor(service: VerificationService);
    create(dto: CreateVerificationDto): Promise<import("./verification.entity").Verification>;
    list(issuerEmail?: string, requesterEmail?: string): Promise<import("./verification.entity").Verification[]>;
    update(id: string, body: Partial<{
        status: 'SENT' | 'PENDING' | 'VERIFIED' | 'REJECTED';
    }>): Promise<import("./verification.entity").Verification>;
    markViewed(id: string): Promise<import("./verification.entity").Verification>;
    remove(id: string): Promise<{
        deleted: boolean;
    }>;
    remind(id: string): Promise<{
        reminded: boolean;
    }>;
}
