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
exports.CertificateController = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const crypto_1 = require("crypto");
const ethers_1 = require("ethers");
const asset_service_1 = require("../assets/asset.service");
const certificate_registry_service_1 = require("../ethereum/contracts/certificate-registry.service");
const ipfs_service_1 = require("../ipfs/ipfs.service");
const certificate_service_1 = require("./certificate.service");
class CertificateStateDto {
}
class CertificateDto {
}
class KeyAccessChallengeRequestDto {
}
class KeyAccessChallengeResponseDto {
}
class KeyUnwrapRequestDto {
}
class KeyUnwrapResponseDto {
}
class BindCertificateRequestDto {
}
class CreateCertificateRecordDto {
}
let CertificateController = class CertificateController {
    constructor(certificates, assetService, ipfsService, certificateService, config) {
        this.certificates = certificates;
        this.assetService = assetService;
        this.ipfsService = ipfsService;
        this.certificateService = certificateService;
        this.challengeTtlMs = 5 * 60 * 1000;
        this.challengeSecret =
            config.get("SHARE_CHALLENGE_SECRET") ||
                config.get("JWT_SECRET") ||
                "dev-share-challenge-secret";
        const configuredVerifyTimeoutMs = Number(config.get("CERTIFICATE_VERIFY_TIMEOUT_MS") || 10000);
        this.chainVerifyTimeoutMs =
            Number.isFinite(configuredVerifyTimeoutMs) && configuredVerifyTimeoutMs > 0
                ? Math.floor(configuredVerifyTimeoutMs)
                : 10000;
    }
    async createCertificateRecord(body) {
        var _a;
        if (!body.metadata || typeof body.metadata !== "object" || Array.isArray(body.metadata)) {
            throw new common_1.BadRequestException("metadata must be a non-null object");
        }
        if (body.asset_id) {
            const existing = await this.certificateService.findByAssetId(body.asset_id);
            if (existing) {
                return this.certificateService.update(existing.id, {
                    metadata: {
                        ...existing.metadata,
                        ...body.metadata,
                    },
                });
            }
        }
        return this.certificateService.create({
            asset_id: (_a = body.asset_id) !== null && _a !== void 0 ? _a : null,
            metadata: body.metadata,
        });
    }
    async getAllCertificates() {
        const certs = await this.certificates.getAllCertificates();
        return certs.map((cert) => ({
            id: cert.id.toString(),
            hash: cert.hash,
            state: cert.state,
        }));
    }
    async getUserCertificates(req, wallet, email) {
        if (!wallet) {
            throw new common_1.BadRequestException("Wallet address is required");
        }
        const byWallet = await this.assetService.getAssetsByOwner(wallet);
        const byEmail = email
            ? await this.assetService.getAssetsByRecipientEmail(email)
            : [];
        const seen = new Set();
        const assets = [...byWallet, ...byEmail].filter((a) => {
            if (seen.has(a.asset_id))
                return false;
            seen.add(a.asset_id);
            return true;
        });
        return assets.map((asset) => ({
            asset_id: asset.asset_id,
            title: asset.title,
            encrypted_cid: asset.encrypted_cid || null,
            created_at: asset.created_at.toISOString(),
            type: asset.type,
            share_token: asset.share_token || null,
            share_link: asset.share_token
                ? `${this.getFrontendBaseUrl()}/view/${asset.share_token}`
                : null,
            certificate_id: asset.certificate_id || null,
        }));
    }
    async getPublicCertificate(req, shareToken) {
        var _a, _b, _c, _d, _e;
        const asset = await this.requireAssetByShareToken(shareToken);
        let verification = null;
        try {
            verification = await this.withTimeout(this.tryVerifyAssetOnChain(asset), this.chainVerifyTimeoutMs);
        }
        catch (err) {
            console.warn("[CertificateController] chain verify failed (non-blocking)", err instanceof Error ? err.message : err);
        }
        return {
            asset_id: asset.asset_id,
            title: asset.title,
            encrypted_cid: asset.encrypted_cid || null,
            created_at: asset.created_at.toISOString(),
            type: asset.type,
            share_token: asset.share_token,
            share_link: `${this.getFrontendBaseUrl()}/view/${asset.share_token}`,
            requires_wallet_unwrap: !!asset.wrapped_key,
            chain_verification: {
                commitment_hash: (_b = (_a = verification === null || verification === void 0 ? void 0 : verification.commitmentHash) !== null && _a !== void 0 ? _a : asset.content_hash) !== null && _b !== void 0 ? _b : "",
                valid: (_c = verification === null || verification === void 0 ? void 0 : verification.valid) !== null && _c !== void 0 ? _c : false,
                certificate_id: (_e = (_d = verification === null || verification === void 0 ? void 0 : verification.activeCertificateId) !== null && _d !== void 0 ? _d : asset.certificate_id) !== null && _e !== void 0 ? _e : null,
                checked_at: new Date().toISOString(),
            },
        };
    }
    async viewCertificate(shareToken, res) {
        console.log(`[viewCertificate] Loading asset for token: ${shareToken}`);
        const asset = await this.requireAssetByShareToken(shareToken);
        if (!asset.encrypted_cid) {
            throw new common_1.NotFoundException("Certificate not found");
        }
        let encryptedBuf;
        try {
            console.log(`[viewCertificate] Fetching from IPFS: ${asset.encrypted_cid}`);
            encryptedBuf = await this.ipfsService.getFromIpfs(asset.encrypted_cid);
            console.log(`[viewCertificate] Fetched ${encryptedBuf.byteLength} bytes`);
        }
        catch (err) {
            console.error("[viewCertificate] IPFS fetch failed:", err);
            throw err;
        }
        let decrypted;
        try {
            if (!asset.wrapped_key) {
                console.warn("[viewCertificate] No wrapped key, serving as-is");
                decrypted = encryptedBuf;
            }
            else {
                const wrappedKeyData = JSON.parse(Buffer.from(asset.wrapped_key, "base64").toString("utf-8"));
                const rawKeyHex = wrappedKeyData.ciphertext.replace("sig_locked_", "");
                const rawKey = Buffer.from(rawKeyHex, "hex");
                const iv = encryptedBuf.subarray(0, 12);
                const ciphertextAndTag = encryptedBuf.subarray(12);
                const tag = ciphertextAndTag.subarray(ciphertextAndTag.length - 16);
                const ciphertext = ciphertextAndTag.subarray(0, ciphertextAndTag.length - 16);
                const decipher = (0, crypto_1.createDecipheriv)("aes-256-gcm", rawKey, iv);
                decipher.setAuthTag(tag);
                decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
                console.log(`[viewCertificate] Decryption successful, size: ${decrypted.length}`);
            }
        }
        catch (err) {
            console.error("[viewCertificate] Decryption failed:", err);
            throw new common_1.NotFoundException("Certificate content not available or decryption failed");
        }
        const contentType = asset.type || "application/pdf";
        res.setHeader("Content-Type", contentType);
        res.setHeader("Content-Disposition", `inline; filename="${asset.title || "certificate"}"`);
        res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
        return res.send(decrypted);
    }
    async issuePublicKeyAccessChallenge(shareToken, body) {
        const walletAddress = this.normalizeWalletAddress(body.walletAddress);
        const asset = await this.requireAssetByShareToken(shareToken);
        if (!asset.wrapped_key) {
            throw new common_1.NotFoundException("Certificate has no wrapped decryption key");
        }
        this.assertWalletCanDecrypt(asset, walletAddress);
        const nonce = (0, crypto_1.randomBytes)(32).toString("hex");
        const expiresAtMs = Date.now() + this.challengeTtlMs;
        const message = this.buildShareAccessMessage({
            shareToken,
            walletAddress,
            nonce,
            expiresAtMs,
        });
        const signedChallenge = this.createSignedChallenge({
            shareToken,
            walletAddress,
            nonce,
            message,
            expiresAtMs,
        });
        return {
            nonce: signedChallenge,
            message,
            expiresAt: new Date(expiresAtMs).toISOString(),
        };
    }
    async unwrapPublicCertificateKey(shareToken, body) {
        const walletAddress = this.normalizeWalletAddress(body.walletAddress);
        if (!body.nonce || !body.signature) {
            throw new common_1.BadRequestException("nonce and signature are required");
        }
        const challenge = this.verifySignedChallenge(body.nonce);
        if (challenge.shareToken !== shareToken) {
            throw new common_1.UnauthorizedException("Challenge scope mismatch");
        }
        if (challenge.walletAddress !== walletAddress) {
            throw new common_1.UnauthorizedException("Challenge wallet mismatch");
        }
        if (Date.now() > challenge.expiresAtMs) {
            throw new common_1.GoneException("Challenge expired");
        }
        let recoveredAddress = "";
        try {
            recoveredAddress = (0, ethers_1.verifyMessage)(challenge.message, body.signature).toLowerCase();
        }
        catch {
            throw new common_1.UnauthorizedException("Invalid signature");
        }
        if (recoveredAddress !== walletAddress) {
            throw new common_1.UnauthorizedException("Signature does not match wallet");
        }
        const asset = await this.requireAssetByShareToken(shareToken);
        if (!asset.wrapped_key) {
            throw new common_1.NotFoundException("Certificate has no wrapped decryption key");
        }
        this.assertWalletCanDecrypt(asset, walletAddress);
        return { wrapped_key: asset.wrapped_key };
    }
    async generateShareLink(assetId) {
        const shareToken = await this.assetService.getOrCreateShareLink(assetId);
        const shareLink = `${this.getFrontendBaseUrl()}/view/${shareToken}`;
        return { share_token: shareToken, share_link: shareLink };
    }
    async bindCertificateToAsset(assetId, body) {
        if (!(body === null || body === void 0 ? void 0 : body.certificateId) || !/^\d+$/.test(body.certificateId)) {
            throw new common_1.BadRequestException("certificateId must be a numeric string");
        }
        const updated = await this.assetService.bindCertificateId(assetId, body.certificateId);
        return {
            asset_id: updated.asset_id,
            certificate_id: updated.certificate_id,
        };
    }
    async notifyRevoked(assetId) {
        const asset = await this.assetService.getAssetById(assetId);
        if (asset === null || asset === void 0 ? void 0 : asset.content_hash) {
            this.certificates.invalidateVerificationCache(asset.content_hash);
        }
        return { ok: true };
    }
    async getCertificateState(id, block) {
        try {
            const certId = BigInt(id);
            const state = block
                ? await this.certificates.getCertificateStateAtBlock(certId, Number(block))
                : await this.certificates.getCertificateState(certId);
            return { certificateId: id, state };
        }
        catch (err) {
            if (err.message === "InvalidInput")
                throw new common_1.BadRequestException(err.message);
            throw err;
        }
    }
    async isCertificateValid(id, block) {
        try {
            const certId = BigInt(id);
            const valid = block
                ? await this.certificates.isCertificateValidAtBlock(certId, Number(block))
                : await this.certificates.isCertificateValid(certId);
            return { certificateId: id, valid };
        }
        catch (err) {
            if (err.message === "InvalidInput")
                throw new common_1.BadRequestException(err.message);
            throw err;
        }
    }
    getFrontendBaseUrl() {
        return (process.env.FRONTEND_URL ||
            process.env.APP_URL ||
            "http://localhost:5173").replace(/\/+$/, "");
    }
    normalizeWalletAddress(walletAddress) {
        if (!walletAddress || !(0, ethers_1.isAddress)(walletAddress)) {
            throw new common_1.BadRequestException("Valid wallet address is required");
        }
        return walletAddress.toLowerCase();
    }
    async requireAssetByShareToken(shareToken) {
        const asset = await this.assetService.getAssetByShareToken(shareToken);
        if (!asset) {
            throw new common_1.BadRequestException("Certificate not found or invalid share link");
        }
        return asset;
    }
    async tryVerifyAssetOnChain(asset) {
        if (!asset.content_hash)
            return null;
        try {
            const certificateId = asset.certificate_id;
            if (certificateId) {
                const fast = await this.certificates.verifyCommitmentHashByCertificateId(asset.content_hash, certificateId);
                if (fast.valid)
                    return fast;
            }
            const scan = await this.certificates.verifyCommitmentHash(asset.content_hash);
            if (scan.valid && scan.activeCertificateId && !certificateId) {
                void this.assetService
                    .bindCertificateId(asset.asset_id, scan.activeCertificateId)
                    .catch(() => { });
            }
            return scan;
        }
        catch (err) {
            console.warn("[CertificateController] tryVerifyAssetOnChain failed", err instanceof Error ? err.message : err);
            return null;
        }
    }
    assertWalletCanDecrypt(asset, walletAddress) {
        const authorized = [asset.owner_id, asset.assigned_nominee_id]
            .filter((value) => !!value)
            .some((value) => value.toLowerCase() === walletAddress);
        if (!authorized) {
            throw new common_1.ForbiddenException("Wallet is not authorized to decrypt this certificate");
        }
    }
    buildShareAccessMessage(params) {
        return [
            "Certisure Wallet Key Access",
            `Share Token: ${params.shareToken}`,
            `Wallet: ${params.walletAddress}`,
            `Nonce: ${params.nonce}`,
            `Expires At: ${new Date(params.expiresAtMs).toISOString()}`,
            "Action: Unwrap certificate key",
        ].join("\n");
    }
    createSignedChallenge(challenge) {
        const payload = Buffer.from(JSON.stringify(challenge)).toString("base64url");
        const signature = (0, crypto_1.createHmac)("sha256", this.challengeSecret)
            .update(payload)
            .digest("base64url");
        return `${payload}.${signature}`;
    }
    verifySignedChallenge(token) {
        const [payload, signature] = token.split(".");
        if (!payload || !signature) {
            throw new common_1.UnauthorizedException("Malformed challenge token");
        }
        const expected = (0, crypto_1.createHmac)("sha256", this.challengeSecret)
            .update(payload)
            .digest("base64url");
        const expectedBuf = Buffer.from(expected);
        const signatureBuf = Buffer.from(signature);
        if (expectedBuf.length !== signatureBuf.length ||
            !(0, crypto_1.timingSafeEqual)(expectedBuf, signatureBuf)) {
            throw new common_1.UnauthorizedException("Invalid challenge signature");
        }
        try {
            const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
            if (!parsed.shareToken ||
                !parsed.walletAddress ||
                !parsed.nonce ||
                !parsed.message ||
                !parsed.expiresAtMs) {
                throw new Error("invalid");
            }
            return parsed;
        }
        catch {
            throw new common_1.UnauthorizedException("Invalid challenge payload");
        }
    }
    shortToken(value) {
        if (!value)
            return "n/a";
        if (value.length <= 12)
            return value;
        return `${value.slice(0, 6)}...${value.slice(-4)}`;
    }
    async withTimeout(promise, timeoutMs) {
        let timeoutHandle = null;
        const timeoutPromise = new Promise((_, reject) => {
            timeoutHandle = setTimeout(() => {
                reject(new common_1.ServiceUnavailableException("Certificate verification timed out."));
            }, timeoutMs);
        });
        try {
            return await Promise.race([promise, timeoutPromise]);
        }
        finally {
            if (timeoutHandle)
                clearTimeout(timeoutHandle);
        }
    }
};
exports.CertificateController = CertificateController;
__decorate([
    (0, common_1.Post)("record"),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [CreateCertificateRecordDto]),
    __metadata("design:returntype", Promise)
], CertificateController.prototype, "createCertificateRecord", null);
__decorate([
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], CertificateController.prototype, "getAllCertificates", null);
__decorate([
    (0, common_1.Get)("my"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)("wallet")),
    __param(2, (0, common_1.Query)("email")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", Promise)
], CertificateController.prototype, "getUserCertificates", null);
__decorate([
    (0, common_1.Get)("public/:shareToken"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)("shareToken")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], CertificateController.prototype, "getPublicCertificate", null);
__decorate([
    (0, common_1.Get)("view/:shareToken"),
    __param(0, (0, common_1.Param)("shareToken")),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], CertificateController.prototype, "viewCertificate", null);
__decorate([
    (0, common_1.Post)("public/:shareToken/challenge"),
    __param(0, (0, common_1.Param)("shareToken")),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, KeyAccessChallengeRequestDto]),
    __metadata("design:returntype", Promise)
], CertificateController.prototype, "issuePublicKeyAccessChallenge", null);
__decorate([
    (0, common_1.Post)("public/:shareToken/unwrap-key"),
    __param(0, (0, common_1.Param)("shareToken")),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, KeyUnwrapRequestDto]),
    __metadata("design:returntype", Promise)
], CertificateController.prototype, "unwrapPublicCertificateKey", null);
__decorate([
    (0, common_1.Get)(":assetId/generate-share-link"),
    __param(0, (0, common_1.Param)("assetId")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], CertificateController.prototype, "generateShareLink", null);
__decorate([
    (0, common_1.Post)(":assetId/bind-certificate"),
    __param(0, (0, common_1.Param)("assetId")),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, BindCertificateRequestDto]),
    __metadata("design:returntype", Promise)
], CertificateController.prototype, "bindCertificateToAsset", null);
__decorate([
    (0, common_1.Post)(":assetId/notify-revoked"),
    __param(0, (0, common_1.Param)("assetId")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], CertificateController.prototype, "notifyRevoked", null);
__decorate([
    (0, common_1.Get)(":id/state"),
    __param(0, (0, common_1.Param)("id")),
    __param(1, (0, common_1.Query)("block")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], CertificateController.prototype, "getCertificateState", null);
__decorate([
    (0, common_1.Get)(":id/valid"),
    __param(0, (0, common_1.Param)("id")),
    __param(1, (0, common_1.Query)("block")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], CertificateController.prototype, "isCertificateValid", null);
exports.CertificateController = CertificateController = __decorate([
    (0, common_1.Controller)("certificates"),
    __metadata("design:paramtypes", [certificate_registry_service_1.CertificateRegistryService,
        asset_service_1.AssetService,
        ipfs_service_1.IpfsService,
        certificate_service_1.CertificateService,
        config_1.ConfigService])
], CertificateController);
