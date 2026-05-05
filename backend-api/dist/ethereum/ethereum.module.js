"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EthereumModule = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const ethereum_provider_service_1 = require("./provider/ethereum-provider.service");
const base_contract_service_1 = require("./contracts/base-contract.service");
const case_registry_service_1 = require("./contracts/case-registry.service");
const role_registry_service_1 = require("./contracts/role-registry.service");
const certificate_registry_service_1 = require("./contracts/certificate-registry.service");
let EthereumModule = class EthereumModule {
};
exports.EthereumModule = EthereumModule;
exports.EthereumModule = EthereumModule = __decorate([
    (0, common_1.Module)({
        imports: [config_1.ConfigModule],
        providers: [
            ethereum_provider_service_1.EthereumProviderService,
            base_contract_service_1.BaseContractService,
            case_registry_service_1.CaseRegistryService,
            role_registry_service_1.RoleRegistryService,
            certificate_registry_service_1.CertificateRegistryService,
        ],
        exports: [
            ethereum_provider_service_1.EthereumProviderService,
            base_contract_service_1.BaseContractService,
            case_registry_service_1.CaseRegistryService,
            role_registry_service_1.RoleRegistryService,
            certificate_registry_service_1.CertificateRegistryService,
        ],
    })
], EthereumModule);
