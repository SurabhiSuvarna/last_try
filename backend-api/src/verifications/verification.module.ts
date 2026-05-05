import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Verification } from './verification.entity';
import { VerificationService } from './verification.service';
import { VerificationController } from './verification.controller';
import { MailerService } from '../certificate-requests/mailer.service';

@Module({
  imports: [TypeOrmModule.forFeature([Verification])],
  providers: [VerificationService, MailerService],
  controllers: [VerificationController],
  exports: [VerificationService],
})
export class VerificationModule {}