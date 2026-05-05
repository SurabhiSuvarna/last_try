"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AiModule = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const ai_summary_entity_1 = require("./ai-summary.entity");
const ai_summary_service_1 = require("./ai-summary.service");
const ai_summary_controller_1 = require("./ai-summary.controller");
const certificate_module_1 = require("../certificates/certificate.module");
const certificate_entity_1 = require("../certificates/certificate.entity");
const user_entity_1 = require("../users/user.entity");
const asset_entity_1 = require("../assets/asset.entity");
const agents_module_1 = require("../agents_present/agents.module");
let AiModule = class AiModule {
};
exports.AiModule = AiModule;
exports.AiModule = AiModule = __decorate([
    (0, common_1.Module)({
        imports: [
            typeorm_1.TypeOrmModule.forFeature([ai_summary_entity_1.AiSummary, certificate_entity_1.Certificate, user_entity_1.User, asset_entity_1.Asset]),
            certificate_module_1.CertificateModule,
            agents_module_1.AgentsModule,
        ],
        providers: [ai_summary_service_1.AiSummaryService],
        controllers: [ai_summary_controller_1.AiSummaryController],
        exports: [ai_summary_service_1.AiSummaryService],
    })
], AiModule);
