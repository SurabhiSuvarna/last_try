import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Verification } from '../verifications/verification.entity';
import { Asset } from '../assets/asset.entity';
import { User } from '../users/user.entity';
import { Certificate } from '../certificates/certificate.entity';
import { DocMetadata } from '../doc-metadata/doc-metadata.entity';
import { AiSummary } from '../ai/ai-summary.entity';
import { Escalation } from './escalation.entity';
import { VerificationAgentService } from './verification-agent.service';
import { VerificationAgentController } from './verification-agent.controller';
import { EscalationService } from './escalation.service';
import { IpfsModule } from '../ipfs/ipfs.module';
import { ExtractModule } from '../extract/extract.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Verification,
      Asset,
      User,
      Certificate,
      DocMetadata,
      AiSummary,
      Escalation,
    ]),
    IpfsModule,
    ExtractModule,
  ],
  providers: [VerificationAgentService, EscalationService],
  controllers: [VerificationAgentController],
  exports: [VerificationAgentService, EscalationService],
})
export class VerificationAgentModule {}