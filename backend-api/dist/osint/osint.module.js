"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OsintModule = void 0;
const common_1 = require("@nestjs/common");
const osint_controller_1 = require("./osint.controller");
const osint_proxy_service_1 = require("./osint-proxy.service");
let OsintModule = class OsintModule {
};
exports.OsintModule = OsintModule;
exports.OsintModule = OsintModule = __decorate([
    (0, common_1.Module)({
        controllers: [osint_controller_1.OsintController],
        providers: [osint_proxy_service_1.OsintProxyService],
        exports: [osint_proxy_service_1.OsintProxyService],
    })
], OsintModule);
