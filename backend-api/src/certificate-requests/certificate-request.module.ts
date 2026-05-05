import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CertificateRequest } from './certificate-request.entity';
import { CertificateRequestService } from './certificate-request.service';
import { CertificateRequestController } from './certificate-request.controller';
import { MailerService } from './mailer.service';
import { User } from '../users/user.entity';

@Module({
  imports: [TypeOrmModule.forFeature([CertificateRequest, User])],
  providers: [CertificateRequestService, MailerService],
  controllers: [CertificateRequestController],
  exports: [CertificateRequestService],
})
export class CertificateRequestModule {}