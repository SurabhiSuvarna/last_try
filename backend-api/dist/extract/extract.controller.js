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
exports.ExtractController = void 0;
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const multer_1 = require("multer");
const extract_service_1 = require("./extract.service");
async function extractPdf(buffer) {
    var _a;
    const pdfParse = require('pdf-parse');
    const fn = typeof pdfParse === 'function' ? pdfParse : pdfParse.default;
    const data = await fn(buffer);
    return ((_a = data === null || data === void 0 ? void 0 : data.text) !== null && _a !== void 0 ? _a : '').trim();
}
async function extractDocx(buffer) {
    var _a;
    const mammoth = require('mammoth');
    const result = await mammoth.extractRawText({ buffer });
    return ((_a = result === null || result === void 0 ? void 0 : result.value) !== null && _a !== void 0 ? _a : '').trim();
}
function detectType(file) {
    var _a, _b;
    const mime = (_a = file.mimetype) !== null && _a !== void 0 ? _a : '';
    const name = ((_b = file.originalname) !== null && _b !== void 0 ? _b : '').toLowerCase();
    if (mime === 'application/pdf' || name.endsWith('.pdf'))
        return 'pdf';
    if (mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
        mime === 'application/msword' ||
        name.endsWith('.docx') ||
        name.endsWith('.doc'))
        return 'docx';
    return null;
}
let ExtractController = class ExtractController {
    constructor(extractService) {
        this.extractService = extractService;
    }
    async extract(file, req) {
        var _a;
        if (!file)
            throw new common_1.BadRequestException('No file uploaded');
        try {
            const result = await this.extractService.extractCertificate(file, (_a = req.user) === null || _a === void 0 ? void 0 : _a.email);
            const mapped = this.extractService.mapFields(result.extractedText);
            return { ...result, extracted: mapped };
        }
        catch (error) {
            throw new common_1.BadRequestException(error instanceof Error ? error.message : 'Failed to extract certificate');
        }
    }
    async uploadFile(file) {
        var _a;
        if (!file)
            throw new common_1.BadRequestException('No file provided');
        const type = detectType(file);
        if (!type) {
            throw new common_1.BadRequestException('Unsupported file type. Please upload a PDF or DOCX file.');
        }
        let text = '';
        try {
            text = type === 'pdf'
                ? await extractPdf(file.buffer)
                : await extractDocx(file.buffer);
        }
        catch (err) {
            throw new common_1.BadRequestException(`Failed to extract text: ${(_a = err === null || err === void 0 ? void 0 : err.message) !== null && _a !== void 0 ? _a : 'unknown error'}`);
        }
        if (!text) {
            throw new common_1.BadRequestException('No text could be extracted. The document may be image-based or empty.');
        }
        return { text };
    }
};
exports.ExtractController = ExtractController;
__decorate([
    (0, common_1.Post)('certificate'),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('file')),
    __param(0, (0, common_1.UploadedFile)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], ExtractController.prototype, "extract", null);
__decorate([
    (0, common_1.Post)('upload-file'),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('file', {
        storage: (0, multer_1.memoryStorage)(),
        limits: { fileSize: 20 * 1024 * 1024 },
    })),
    __param(0, (0, common_1.UploadedFile)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], ExtractController.prototype, "uploadFile", null);
exports.ExtractController = ExtractController = __decorate([
    (0, common_1.Controller)('extract'),
    __metadata("design:paramtypes", [extract_service_1.ExtractService])
], ExtractController);
