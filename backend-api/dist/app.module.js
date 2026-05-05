"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppModule = void 0;
const escalation_entity_1 = require("./verification-agent/escalation.entity");
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const config_1 = require("@nestjs/config");
const user_entity_1 = require("./users/user.entity");
const asset_entity_1 = require("./assets/asset.entity");
const auth_module_1 = require("./auth/auth.module");
const ipfs_module_1 = require("./ipfs/ipfs.module");
const certificate_module_1 = require("./certificates/certificate.module");
const ethereum_module_1 = require("./ethereum/ethereum.module");
const indexer_module_1 = require("./indexer/indexer.module");
const extract_module_1 = require("./extract/extract.module");
const app_controller_1 = require("./app.controller");
const document_request_module_1 = require("./doc-requests/document-request.module");
const document_request_template_entity_1 = require("./doc-requests/document-request-template.entity");
const document_request_item_entity_1 = require("./doc-requests/document-request-item.entity");
const document_request_invite_entity_1 = require("./doc-requests/document-request-invite.entity");
const document_request_submission_entity_1 = require("./doc-requests/document-request-submission.entity");
const document_share_session_entity_1 = require("./doc-requests/document-share-session.entity");
const document_share_session_item_entity_1 = require("./doc-requests/document-share-session-item.entity");
const auth_challenge_entity_1 = require("./auth/entities/auth-challenge.entity");
const wallet_consent_entity_1 = require("./auth/entities/wallet-consent.entity");
const wallet_link_entity_1 = require("./auth/entities/wallet-link.entity");
const agents_module_1 = require("./agents_present/agents.module");
const certificate_entity_1 = require("./certificates/certificate.entity");
const certificate_request_module_1 = require("./certificate-requests/certificate-request.module");
const certificate_request_entity_1 = require("./certificate-requests/certificate-request.entity");
const verification_module_1 = require("./verifications/verification.module");
const verification_entity_1 = require("./verifications/verification.entity");
const ai_module_1 = require("./ai/ai.module");
const ai_summary_entity_1 = require("./ai/ai-summary.entity");
const verification_agent_module_1 = require("./verification-agent/verification-agent.module");
const doc_metadata_entity_1 = require("./doc-metadata/doc-metadata.entity");
const osint_module_1 = require("./osint/osint.module");
let AppModule = class AppModule {
};
exports.AppModule = AppModule;
exports.AppModule = AppModule = __decorate([
    (0, common_1.Module)({
        imports: [
            config_1.ConfigModule.forRoot({ isGlobal: true }),
            typeorm_1.TypeOrmModule.forRootAsync({
                useFactory: () => {
                    console.log('DB URL:', process.env.POSTGRES_URL);
                    return {
                        type: 'postgres',
                        url: process.env.POSTGRES_URL,
                        entities: [
                            user_entity_1.User,
                            asset_entity_1.Asset,
                            document_request_template_entity_1.DocumentRequestTemplate,
                            document_request_item_entity_1.DocumentRequestItem,
                            document_request_invite_entity_1.DocumentRequestInvite,
                            document_request_submission_entity_1.DocumentRequestSubmission,
                            document_share_session_entity_1.DocumentShareSession,
                            document_share_session_item_entity_1.DocumentShareSessionItem,
                            auth_challenge_entity_1.AuthChallenge,
                            wallet_consent_entity_1.WalletConsent,
                            wallet_link_entity_1.WalletLink,
                            certificate_request_entity_1.CertificateRequest,
                            verification_entity_1.Verification,
                            ai_summary_entity_1.AiSummary,
                            certificate_entity_1.Certificate,
                            doc_metadata_entity_1.DocMetadata,
                            escalation_entity_1.Escalation,
                        ],
                        ssl: { rejectUnauthorized: false },
                        synchronize: false,
                        logging: false,
                    };
                },
            }),
            typeorm_1.TypeOrmModule.forFeature([user_entity_1.User, asset_entity_1.Asset]),
            auth_module_1.AuthModule,
            ipfs_module_1.IpfsModule,
            certificate_module_1.CertificateModule,
            ethereum_module_1.EthereumModule,
            indexer_module_1.IndexerModule,
            extract_module_1.ExtractModule,
            document_request_module_1.DocumentRequestModule,
            certificate_request_module_1.CertificateRequestModule,
            verification_module_1.VerificationModule,
            ai_module_1.AiModule,
            agents_module_1.AgentsModule,
            verification_agent_module_1.VerificationAgentModule,
            osint_module_1.OsintModule,
        ],
        controllers: [app_controller_1.AppController],
        providers: [],
    })
], AppModule);
