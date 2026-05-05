import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ExtractController } from './extract.controller';
import { ExtractService } from './extract.service';

import { AiModule } from '../ai/ai.module';
import { CertificateModule } from '../certificates/certificate.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([]),
    AiModule,
    CertificateModule,
  ],
  controllers: [ExtractController],
  providers: [ExtractService],
  exports: [ExtractService],
})
export class ExtractModule {}