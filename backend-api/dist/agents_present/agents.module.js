"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AgentsModule = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const certificate_entity_1 = require("../certificates/certificate.entity");
const asset_entity_1 = require("../assets/asset.entity");
const asset_module_1 = require("../assets/asset.module");
const verification_entity_1 = require("../verifications/verification.entity");
const certificate_aggregation_service_1 = require("./certificate-aggregation.service");
const certificate_aggregation_controller_1 = require("./certificate-aggregation.controller");
const validation_discovery_service_1 = require("./validation-discovery.service");
const presentation_agent_service_1 = require("./presentation-agent.service");
const explanation_agent_service_1 = require("./explanation-agent.service");
const verification_agent_controller_1 = require("./verification-agent.controller");
const certificate_request_entity_1 = require("../certificate-requests/certificate-request.entity");
let AgentsModule = class AgentsModule {
};
exports.AgentsModule = AgentsModule;
exports.AgentsModule = AgentsModule = __decorate([
    (0, common_1.Module)({
        imports: [
            typeorm_1.TypeOrmModule.forFeature([certificate_entity_1.Certificate, asset_entity_1.Asset, verification_entity_1.Verification, certificate_request_entity_1.CertificateRequest]),
            asset_module_1.AssetModule,
        ],
        providers: [
            certificate_aggregation_service_1.CertificateAggregationService,
            validation_discovery_service_1.ValidationDiscoveryService,
            presentation_agent_service_1.PresentationAgentService,
            explanation_agent_service_1.ExplanationAgentService
        ],
        controllers: [
            certificate_aggregation_controller_1.CertificateAggregationController,
            verification_agent_controller_1.VerificationAgentController
        ],
        exports: [
            certificate_aggregation_service_1.CertificateAggregationService,
            validation_discovery_service_1.ValidationDiscoveryService,
        ],
    })
], AgentsModule);
