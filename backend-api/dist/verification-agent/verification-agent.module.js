"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.VerificationAgentModule = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const verification_entity_1 = require("../verifications/verification.entity");
const asset_entity_1 = require("../assets/asset.entity");
const user_entity_1 = require("../users/user.entity");
const certificate_entity_1 = require("../certificates/certificate.entity");
const doc_metadata_entity_1 = require("../doc-metadata/doc-metadata.entity");
const ai_summary_entity_1 = require("../ai/ai-summary.entity");
const escalation_entity_1 = require("./escalation.entity");
const verification_agent_service_1 = require("./verification-agent.service");
const verification_agent_controller_1 = require("./verification-agent.controller");
const escalation_service_1 = require("./escalation.service");
const ipfs_module_1 = require("../ipfs/ipfs.module");
const extract_module_1 = require("../extract/extract.module");
let VerificationAgentModule = class VerificationAgentModule {
};
exports.VerificationAgentModule = VerificationAgentModule;
exports.VerificationAgentModule = VerificationAgentModule = __decorate([
    (0, common_1.Module)({
        imports: [
            typeorm_1.TypeOrmModule.forFeature([
                verification_entity_1.Verification,
                asset_entity_1.Asset,
                user_entity_1.User,
                certificate_entity_1.Certificate,
                doc_metadata_entity_1.DocMetadata,
                ai_summary_entity_1.AiSummary,
                escalation_entity_1.Escalation,
            ]),
            ipfs_module_1.IpfsModule,
            extract_module_1.ExtractModule,
        ],
        providers: [verification_agent_service_1.VerificationAgentService, escalation_service_1.EscalationService],
        controllers: [verification_agent_controller_1.VerificationAgentController],
        exports: [verification_agent_service_1.VerificationAgentService, escalation_service_1.EscalationService],
    })
], VerificationAgentModule);
