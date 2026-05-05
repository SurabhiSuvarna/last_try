import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Certificate } from "../certificates/certificate.entity";
import { Asset } from "../assets/asset.entity";
import { AssetModule } from "../assets/asset.module";
import { Verification } from "../verifications/verification.entity";
import { CertificateAggregationService } from "./certificate-aggregation.service";
import { CertificateAggregationController } from "./certificate-aggregation.controller";
import { ValidationDiscoveryService } from "./validation-discovery.service";
import { PresentationAgentService } from "./presentation-agent.service";
import { ExplanationAgentService } from "./explanation-agent.service";
import { VerificationAgentController } from "./verification-agent.controller";
import { CertificateRequest } from "../certificate-requests/certificate-request.entity";
@Module({
  imports: [
    TypeOrmModule.forFeature([Certificate, Asset, Verification,CertificateRequest]),
    AssetModule,
  ],
  providers: [
    CertificateAggregationService,
    ValidationDiscoveryService,
    PresentationAgentService,
  ExplanationAgentService
  ],
  controllers: [
    CertificateAggregationController,
    VerificationAgentController
  ],
  exports: [
    CertificateAggregationService,
    ValidationDiscoveryService,
  ],
})
export class AgentsModule {}


