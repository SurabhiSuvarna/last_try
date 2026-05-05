// import { Module } from '@nestjs/common';
// import { TypeOrmModule } from '@nestjs/typeorm';
// import { ConfigModule } from '@nestjs/config';

// import { User } from './users/user.entity';
// import { Asset } from './assets/asset.entity';
// import { AuthModule } from './auth/auth.module';
// import { IpfsModule } from './ipfs/ipfs.module';
// import { CertificateModule } from './certificates/certificate.module';
// import { EthereumModule } from './ethereum/ethereum.module';
// import { IndexerModule } from './indexer/indexer.module';
// import { ExtractModule } from './extract/extract.module';
// import { AppController } from './app.controller';
// import { DocumentRequestModule } from './doc-requests/document-request.module';
// import { DocumentRequestTemplate } from './doc-requests/document-request-template.entity';
// import { DocumentRequestItem } from './doc-requests/document-request-item.entity';
// import { DocumentRequestInvite } from './doc-requests/document-request-invite.entity';
// import { DocumentRequestSubmission } from './doc-requests/document-request-submission.entity';
// import { DocumentShareSession } from './doc-requests/document-share-session.entity';
// import { DocumentShareSessionItem } from './doc-requests/document-share-session-item.entity';
// import { AuthChallenge } from './auth/entities/auth-challenge.entity';
// import { WalletConsent } from './auth/entities/wallet-consent.entity';
// import { WalletLink } from './auth/entities/wallet-link.entity';
// import { AgentsModule } from './agents_present/agents.module';
// import { Certificate } from './certificates/certificate.entity';

// // ✅ Certificate Requests
// import { CertificateRequestModule } from './certificate-requests/certificate-request.module';
// import { CertificateRequest } from './certificate-requests/certificate-request.entity';

// // ✅ Verifications
// import { VerificationModule } from './verifications/verification.module';
// import { Verification } from './verifications/verification.entity';

// // ✅ AI
// import { AiModule } from './ai/ai.module';
// import { AiSummary } from './ai/ai-summary.entity';

// // ✅ Verification Agent
// import { VerificationAgentModule } from './verification-agent/verification-agent.module';

// @Module({
//   imports: [
//     ConfigModule.forRoot({
//       isGlobal: true,
//     }),

//     TypeOrmModule.forRootAsync({
//       useFactory: () => {
//         console.log('DB URL:', process.env.POSTGRES_URL);
//         return {
//           type: 'postgres',
//           url: process.env.POSTGRES_URL,
//           entities: [
//             User,
//             Asset,
//             DocumentRequestTemplate,
//             DocumentRequestItem,
//             DocumentRequestInvite,
//             DocumentRequestSubmission,
//             DocumentShareSession,
//             DocumentShareSessionItem,
//             AuthChallenge,
//             WalletConsent,
//             WalletLink,
//             CertificateRequest,
//             Verification,
//             AiSummary,
//             Certificate,
//           ],
//           ssl: {
//             rejectUnauthorized: false,
//           },
//           synchronize: false,
//           logging: false,
//         };
//       },
//     }),

//     TypeOrmModule.forFeature([User, Asset]),

//     AuthModule,
//     IpfsModule,
//     CertificateModule,
//     EthereumModule,
//     IndexerModule,
//     ExtractModule,
//     DocumentRequestModule,
//     CertificateRequestModule,
//     VerificationModule,
//     AiModule,
//     AgentsModule,
//     VerificationAgentModule, // ✅ ADDED — registers /api/verification-agent/* routes
//   ],
//   controllers: [AppController],
//   providers: [],
// })
// export class AppModule {}





import { Escalation } from './verification-agent/escalation.entity';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';

import { User } from './users/user.entity';
import { Asset } from './assets/asset.entity';
import { AuthModule } from './auth/auth.module';
import { IpfsModule } from './ipfs/ipfs.module';
import { CertificateModule } from './certificates/certificate.module';
import { EthereumModule } from './ethereum/ethereum.module';
import { IndexerModule } from './indexer/indexer.module';
import { ExtractModule } from './extract/extract.module';
import { AppController } from './app.controller';
import { DocumentRequestModule } from './doc-requests/document-request.module';
import { DocumentRequestTemplate } from './doc-requests/document-request-template.entity';
import { DocumentRequestItem } from './doc-requests/document-request-item.entity';
import { DocumentRequestInvite } from './doc-requests/document-request-invite.entity';
import { DocumentRequestSubmission } from './doc-requests/document-request-submission.entity';
import { DocumentShareSession } from './doc-requests/document-share-session.entity';
import { DocumentShareSessionItem } from './doc-requests/document-share-session-item.entity';
import { AuthChallenge } from './auth/entities/auth-challenge.entity';
import { WalletConsent } from './auth/entities/wallet-consent.entity';
import { WalletLink } from './auth/entities/wallet-link.entity';
import { AgentsModule } from './agents_present/agents.module';
import { Certificate } from './certificates/certificate.entity';

// ✅ Certificate Requests
import { CertificateRequestModule } from './certificate-requests/certificate-request.module';
import { CertificateRequest } from './certificate-requests/certificate-request.entity';

// ✅ Verifications
import { VerificationModule } from './verifications/verification.module';
import { Verification } from './verifications/verification.entity';

// ✅ AI
import { AiModule } from './ai/ai.module';
import { AiSummary } from './ai/ai-summary.entity';

// ✅ Verification Agent
import { VerificationAgentModule } from './verification-agent/verification-agent.module';

// ✅ Doc Metadata
import { DocMetadata } from './doc-metadata/doc-metadata.entity';
import { OsintModule } from './osint/osint.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),

    TypeOrmModule.forRootAsync({
      useFactory: () => {
        console.log('DB URL:', process.env.POSTGRES_URL);
        return {
          type: 'postgres',
          url: process.env.POSTGRES_URL,
          entities: [
            User,
            Asset,
            DocumentRequestTemplate,
            DocumentRequestItem,
            DocumentRequestInvite,
            DocumentRequestSubmission,
            DocumentShareSession,
            DocumentShareSessionItem,
            AuthChallenge,
            WalletConsent,
            WalletLink,
            CertificateRequest,
            Verification,
            AiSummary,
            Certificate,
            DocMetadata,
            Escalation, // ← NEW
          ],
          ssl: { rejectUnauthorized: false },
          synchronize: false,
          logging: false,
        };
      },
    }),

    TypeOrmModule.forFeature([User, Asset]),

    AuthModule,
    IpfsModule,
    CertificateModule,
    EthereumModule,
    IndexerModule,
    ExtractModule,
    DocumentRequestModule,
    CertificateRequestModule,
    VerificationModule,
    AiModule,
    AgentsModule,
    VerificationAgentModule, // ← registers /api/verification-agent/* routes
    OsintModule,
  ],
  controllers: [AppController],
  providers: [],
})
export class AppModule {}
