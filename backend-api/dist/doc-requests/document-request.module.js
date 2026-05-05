"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DocumentRequestModule = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const document_request_template_entity_1 = require("./document-request-template.entity");
const document_request_item_entity_1 = require("./document-request-item.entity");
const document_request_invite_entity_1 = require("./document-request-invite.entity");
const document_request_submission_entity_1 = require("./document-request-submission.entity");
const document_share_session_entity_1 = require("./document-share-session.entity");
const document_share_session_item_entity_1 = require("./document-share-session-item.entity");
const asset_entity_1 = require("../assets/asset.entity");
const user_entity_1 = require("../users/user.entity");
const document_request_service_1 = require("./document-request.service");
const document_request_controller_1 = require("./document-request.controller");
const document_request_public_controller_1 = require("./document-request-public.controller");
const email_service_1 = require("./email.service");
const ipfs_module_1 = require("../ipfs/ipfs.module");
const verification_agent_module_1 = require("../verification-agent/verification-agent.module");
const osint_intake_service_1 = require("./osint-intake.service");
let DocumentRequestModule = class DocumentRequestModule {
};
exports.DocumentRequestModule = DocumentRequestModule;
exports.DocumentRequestModule = DocumentRequestModule = __decorate([
    (0, common_1.Module)({
        imports: [
            typeorm_1.TypeOrmModule.forFeature([
                document_request_template_entity_1.DocumentRequestTemplate,
                document_request_item_entity_1.DocumentRequestItem,
                document_request_invite_entity_1.DocumentRequestInvite,
                document_request_submission_entity_1.DocumentRequestSubmission,
                document_share_session_entity_1.DocumentShareSession,
                document_share_session_item_entity_1.DocumentShareSessionItem,
                asset_entity_1.Asset,
                user_entity_1.User,
            ]),
            ipfs_module_1.IpfsModule,
            verification_agent_module_1.VerificationAgentModule,
        ],
        providers: [document_request_service_1.DocumentRequestService, email_service_1.EmailService, osint_intake_service_1.OsintIntakeService],
        controllers: [document_request_controller_1.DocumentRequestController, document_request_public_controller_1.DocumentRequestPublicController],
        exports: [document_request_service_1.DocumentRequestService, email_service_1.EmailService],
    })
], DocumentRequestModule);
