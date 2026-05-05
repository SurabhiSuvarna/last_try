import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AiSummary } from './ai-summary.entity';
import { AiSummaryService } from './ai-summary.service';
import { AiSummaryController } from './ai-summary.controller';

import { CertificateModule } from '../certificates/certificate.module';
import { Certificate } from '../certificates/certificate.entity';
import { User } from '../users/user.entity';
import { Asset } from '../assets/asset.entity';
import { AgentsModule } from '../agents_present/agents.module';

@Module({
  imports: [
    // Asset is re-added: recipient_email lives on assets table, not in certificate.metadata
    TypeOrmModule.forFeature([AiSummary, Certificate, User, Asset]),
    CertificateModule,
    AgentsModule,
  ],
  providers: [AiSummaryService],
  controllers: [AiSummaryController],
  exports: [AiSummaryService],
})
export class AiModule {}