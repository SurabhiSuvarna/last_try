"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OsintController = void 0;
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const multer_1 = require("multer");
const jwt_auth_guard_1 = require("../auth/jwt-auth.guard");
const osint_proxy_service_1 = require("./osint-proxy.service");
let OsintController = class OsintController {
    constructor(osintProxy) {
        this.osintProxy = osintProxy;
    }
    health() {
        return this.osintProxy.get('/health');
    }
    ready() {
        return this.osintProxy.get('/ready');
    }
    resolveIdentity(query) {
        return this.osintProxy.get('/resolve_identity', query);
    }
    resolveIdentityIntake(resume, body) {
        return this.osintProxy.resolveIdentityIntake({ resume, body });
    }
    searchUsernameFiltered(query) {
        return this.osintProxy.get('/search_username_filtered', query);
    }
    searchGithub(query) {
        return this.osintProxy.get('/search_github', query);
    }
    searchAcademic(query) {
        return this.osintProxy.get('/search_academic', query);
    }
};
exports.OsintController = OsintController;
__decorate([
    (0, common_1.Get)('health'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], OsintController.prototype, "health", null);
__decorate([
    (0, common_1.Get)('ready'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], OsintController.prototype, "ready", null);
__decorate([
    (0, common_1.Get)('resolve-identity'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], OsintController.prototype, "resolveIdentity", null);
__decorate([
    (0, common_1.Post)('resolve-identity-intake'),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('resume', {
        storage: (0, multer_1.memoryStorage)(),
        limits: { fileSize: 25 * 1024 * 1024 },
    })),
    __param(0, (0, common_1.UploadedFile)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], OsintController.prototype, "resolveIdentityIntake", null);
__decorate([
    (0, common_1.Get)('search-username-filtered'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], OsintController.prototype, "searchUsernameFiltered", null);
__decorate([
    (0, common_1.Get)('search-github'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], OsintController.prototype, "searchGithub", null);
__decorate([
    (0, common_1.Get)('search-academic'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], OsintController.prototype, "searchAcademic", null);
exports.OsintController = OsintController = __decorate([
    (0, common_1.Controller)('osint'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __metadata("design:paramtypes", [osint_proxy_service_1.OsintProxyService])
], OsintController);
