"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.IpfsModule = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const asset_entity_1 = require("../assets/asset.entity");
const asset_module_1 = require("../assets/asset.module");
const ipfs_service_1 = require("./ipfs.service");
const ipfs_controller_1 = require("./ipfs.controller");
const mailer_service_1 = require("../certificate-requests/mailer.service");
let IpfsModule = class IpfsModule {
};
exports.IpfsModule = IpfsModule;
exports.IpfsModule = IpfsModule = __decorate([
    (0, common_1.Module)({
        imports: [typeorm_1.TypeOrmModule.forFeature([asset_entity_1.Asset]), asset_module_1.AssetModule],
        providers: [ipfs_service_1.IpfsService, mailer_service_1.MailerService],
        controllers: [ipfs_controller_1.IpfsController],
        exports: [ipfs_service_1.IpfsService],
    })
], IpfsModule);
