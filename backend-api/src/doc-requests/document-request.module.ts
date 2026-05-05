import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DocumentRequestTemplate } from './document-request-template.entity';
import { DocumentRequestItem } from './document-request-item.entity';
import { DocumentRequestInvite } from './document-request-invite.entity';
import { DocumentRequestSubmission } from './document-request-submission.entity';
import { DocumentShareSession } from './document-share-session.entity';
import { DocumentShareSessionItem } from './document-share-session-item.entity';
import { Asset } from '../assets/asset.entity';
import { User } from '../users/user.entity';
import { DocumentRequestService } from './document-request.service';
import { DocumentRequestController } from './document-request.controller';
import { DocumentRequestPublicController } from './document-request-public.controller';
import { EmailService } from './email.service';
import { IpfsModule } from '../ipfs/ipfs.module';
import { VerificationAgentModule } from '../verification-agent/verification-agent.module';
import { OsintIntakeService } from './osint-intake.service';

@Module({
    imports: [
        TypeOrmModule.forFeature([
            DocumentRequestTemplate,
            DocumentRequestItem,
            DocumentRequestInvite,
            DocumentRequestSubmission,
            DocumentShareSession,
            DocumentShareSessionItem,
            Asset,
            User,
        ]),
        IpfsModule,
        VerificationAgentModule,
    ],
    providers: [DocumentRequestService, EmailService, OsintIntakeService],
    controllers: [DocumentRequestController, DocumentRequestPublicController],
    exports: [DocumentRequestService, EmailService],
})
export class DocumentRequestModule { }
