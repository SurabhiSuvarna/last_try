"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CertificateRequestModule = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const certificate_request_entity_1 = require("./certificate-request.entity");
const certificate_request_service_1 = require("./certificate-request.service");
const certificate_request_controller_1 = require("./certificate-request.controller");
const mailer_service_1 = require("./mailer.service");
const user_entity_1 = require("../users/user.entity");
let CertificateRequestModule = class CertificateRequestModule {
};
exports.CertificateRequestModule = CertificateRequestModule;
exports.CertificateRequestModule = CertificateRequestModule = __decorate([
    (0, common_1.Module)({
        imports: [typeorm_1.TypeOrmModule.forFeature([certificate_request_entity_1.CertificateRequest, user_entity_1.User])],
        providers: [certificate_request_service_1.CertificateRequestService, mailer_service_1.MailerService],
        controllers: [certificate_request_controller_1.CertificateRequestController],
        exports: [certificate_request_service_1.CertificateRequestService],
    })
], CertificateRequestModule);
