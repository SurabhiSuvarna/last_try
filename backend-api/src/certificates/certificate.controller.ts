// import {
//   BadRequestException,
//   Body,
//   Controller,
//   ForbiddenException,
//   Get,
//   GoneException,
//   NotFoundException,
//   Param,
//   Post,
//   Query,
//   Req,
//   ServiceUnavailableException,
//   UnauthorizedException,
//   Res,
// } from "@nestjs/common";
// import { ConfigService } from "@nestjs/config";
// import { createHmac, randomBytes, timingSafeEqual } from "crypto";
// import { isAddress, verifyMessage } from "ethers";
// import { Request, Response } from "express";
// import { Asset } from "../assets/asset.entity";
// import { AssetService } from "../assets/asset.service";
// import { CommitmentVerification, CertificateRegistryService } from "../ethereum/contracts/certificate-registry.service";
// import { IpfsService } from "../ipfs/ipfs.service";

// class CertificateStateDto {
//   certificateId: string;
//   state: number;
// }

// class CertificateDto {
//   id: string;
//   hash: string;
//   state: number;
// }

// interface CertificateWithShareLink {
//   asset_id: string;
//   title: string;
//   encrypted_cid: string | null;
//   created_at: string;
//   type: string | null;
//   share_token: string | null;
//   share_link: string | null;
// }

// interface PublicCertificateDto extends CertificateWithShareLink {
//   chain_verification: {
//     commitment_hash: string;
//     valid: boolean;
//     certificate_id: string | null;
//     checked_at: string;
//   };
//   requires_wallet_unwrap: boolean;
// }

// class KeyAccessChallengeRequestDto {
//   walletAddress!: string;
// }

// class KeyAccessChallengeResponseDto {
//   nonce!: string;
//   message!: string;
//   expiresAt!: string;
// }

// class KeyUnwrapRequestDto {
//   walletAddress!: string;
//   nonce!: string;
//   signature!: string;
// }

// class KeyUnwrapResponseDto {
//   wrapped_key!: string;
// }

// class BindCertificateRequestDto {
//   certificateId!: string;
// }

// interface ShareAccessChallenge {
//   shareToken: string;
//   walletAddress: string;
//   nonce: string;
//   message: string;
//   expiresAtMs: number;
// }

// @Controller("certificates")
// export class CertificateController {
//   private readonly challengeTtlMs = 5 * 60 * 1000;
//   private readonly challengeSecret: string;
//   private readonly chainVerifyTimeoutMs: number;

//   constructor(
//     private readonly certificates: CertificateRegistryService,
//     private readonly assetService: AssetService,
//     private readonly ipfsService: IpfsService,
//     config: ConfigService,
//   ) {
//     this.challengeSecret =
//       config.get<string>("SHARE_CHALLENGE_SECRET") ||
//       config.get<string>("JWT_SECRET") ||
//       "dev-share-challenge-secret";
//     const configuredVerifyTimeoutMs = Number(
//       config.get<string>("CERTIFICATE_VERIFY_TIMEOUT_MS") || 10_000,
//     );
//     this.chainVerifyTimeoutMs =
//       Number.isFinite(configuredVerifyTimeoutMs) && configuredVerifyTimeoutMs > 0
//         ? Math.floor(configuredVerifyTimeoutMs)
//         : 10_000;
//   }

//   @Get()
//   async getAllCertificates(): Promise<CertificateDto[]> {
//     const certs = await this.certificates.getAllCertificates();
//     return certs.map((cert) => ({
//       id: cert.id.toString(),
//       hash: cert.hash,
//       state: cert.state,
//     }));
//   }

//   @Get("my")
// async getUserCertificates(
//   @Req() req: Request,
//   @Query("wallet") wallet: string,
//   @Query("email") email?: string,
// ): Promise<CertificateWithShareLink[]> {
//   if (!wallet) {
//     throw new BadRequestException("Wallet address is required");
//   }
//   const byWallet = await this.assetService.getAssetsByOwner(wallet);
//   const byEmail = email ? await this.assetService.getAssetsByRecipientEmail(email) : [];
//   const seen = new Set<string>();
//   const assets = [...byWallet, ...byEmail].filter((a) => {
//     if (seen.has(a.asset_id)) return false;
//     seen.add(a.asset_id);
//     return true;
//   });
//   return assets.map((asset) => ({
//     asset_id: asset.asset_id,
//       title: asset.title,
//       encrypted_cid: asset.encrypted_cid || null,
//       created_at: asset.created_at.toISOString(),
//       type: asset.type,
//       share_token: asset.share_token || null,
//       share_link: asset.share_token
//         ? `${this.getAppBaseUrl(req)}/view/${asset.share_token}`
//         : null,
//       certificate_id: asset.certificate_id || null,
//     }));
//   }

//   @Get("public/:shareToken")
//   async getPublicCertificate(
//     @Req() req: Request,
//     @Param("shareToken") shareToken: string,
//   ): Promise<PublicCertificateDto> {
//     const startedAt = Date.now();
//     console.log("[CertificateController] public:get:start", {
//       shareToken: this.shortToken(shareToken),
//     });
//     const asset = await this.requireAssetByShareToken(shareToken);
//     const verification = await this.verifyAssetOnChain(asset);
//     console.log("[CertificateController] public:get:ready", {
//       shareToken: this.shortToken(shareToken),
//       assetId: asset.asset_id,
//       cid: this.shortToken(asset.encrypted_cid || undefined),
//       requiresWalletUnwrap: !!asset.wrapped_key,
//       certificateId: verification.activeCertificateId,
//       durationMs: Date.now() - startedAt,
//     });

//     return {
//       asset_id: asset.asset_id,
//       title: asset.title,
//       encrypted_cid: asset.encrypted_cid || null,
//       created_at: asset.created_at.toISOString(),
//       type: asset.type,
//       share_token: asset.share_token,
//       share_link: `${this.getAppBaseUrl(req)}/view/${asset.share_token}`,
//       requires_wallet_unwrap: !!asset.wrapped_key,
//       chain_verification: {
//         commitment_hash: verification.commitmentHash,
//         valid: verification.valid,
//         certificate_id: verification.activeCertificateId,
//         checked_at: new Date().toISOString(),
//       },
//     };
//   }

//   @Post("public/:shareToken/challenge")
//   async issuePublicKeyAccessChallenge(
//     @Param("shareToken") shareToken: string,
//     @Body() body: KeyAccessChallengeRequestDto,
//   ): Promise<KeyAccessChallengeResponseDto> {
//     console.log("[CertificateController] public:challenge:start", {
//       shareToken: this.shortToken(shareToken),
//       walletAddress: body.walletAddress,
//     });
//     const walletAddress = this.normalizeWalletAddress(body.walletAddress);
//     const asset = await this.requireAssetByShareToken(shareToken);

//     if (!asset.wrapped_key) {
//       throw new NotFoundException("Certificate has no wrapped decryption key");
//     }

//     await this.verifyAssetOnChain(asset);
//     this.assertWalletCanDecrypt(asset, walletAddress);
//     const nonce = randomBytes(32).toString("hex");
//     const expiresAtMs = Date.now() + this.challengeTtlMs;
//     const message = this.buildShareAccessMessage({
//       shareToken,
//       walletAddress,
//       nonce,
//       expiresAtMs,
//     });
//     const signedChallenge = this.createSignedChallenge({
//       shareToken,
//       walletAddress,
//       nonce,
//       message,
//       expiresAtMs,
//     });

//     // `nonce` carries a signed challenge token.
//     console.log("[CertificateController] public:challenge:issued", {
//       shareToken: this.shortToken(shareToken),
//       walletAddress,
//       expiresAt: new Date(expiresAtMs).toISOString(),
//     });
//     return {
//       nonce: signedChallenge,
//       message,
//       expiresAt: new Date(expiresAtMs).toISOString(),
//     };
//   }

//   @Post("public/:shareToken/unwrap-key")
//   async unwrapPublicCertificateKey(
//     @Param("shareToken") shareToken: string,
//     @Body() body: KeyUnwrapRequestDto,
//   ): Promise<KeyUnwrapResponseDto> {
//     console.log("[CertificateController] public:unwrap:start", {
//       shareToken: this.shortToken(shareToken),
//       walletAddress: body.walletAddress,
//     });
//     const walletAddress = this.normalizeWalletAddress(body.walletAddress);
//     if (!body.nonce || !body.signature) {
//       throw new BadRequestException("nonce and signature are required");
//     }

//     const challenge = this.verifySignedChallenge(body.nonce);
//     if (challenge.shareToken !== shareToken) {
//       throw new UnauthorizedException("Challenge scope mismatch");
//     }
//     if (challenge.walletAddress !== walletAddress) {
//       throw new UnauthorizedException("Challenge wallet mismatch");
//     }
//     if (Date.now() > challenge.expiresAtMs) {
//       throw new GoneException("Challenge expired");
//     }

//     let recoveredAddress = "";
//     try {
//       recoveredAddress = verifyMessage(challenge.message, body.signature).toLowerCase();
//     } catch {
//       throw new UnauthorizedException("Invalid signature");
//     }
//     if (recoveredAddress !== walletAddress) {
//       throw new UnauthorizedException("Signature does not match wallet");
//     }

//     const asset = await this.requireAssetByShareToken(shareToken);
//     if (!asset.wrapped_key) {
//       throw new NotFoundException("Certificate has no wrapped decryption key");
//     }

//     await this.verifyAssetOnChain(asset);
//     this.assertWalletCanDecrypt(asset, walletAddress);

//     console.log("[CertificateController] public:unwrap:granted", {
//       shareToken: this.shortToken(shareToken),
//       walletAddress,
//       assetId: asset.asset_id,
//     });
//     return { wrapped_key: asset.wrapped_key };
//   }

//   @Get("view/:shareToken")
//   async viewCertificate(
//     @Param("shareToken") shareToken: string,
//     @Res() res: Response,
//   ) {
//     const startedAt = Date.now();
//     console.log("[CertificateController] view:start", {
//       shareToken: this.shortToken(shareToken),
//     });
//     const asset = await this.requireAssetByShareToken(shareToken);
//     if (!asset.encrypted_cid) {
//       throw new NotFoundException("Certificate not found");
//     }

//     await this.verifyAssetOnChain(asset);
//     console.log("[CertificateController] view:ipfs-fetch:start", {
//       shareToken: this.shortToken(shareToken),
//       assetId: asset.asset_id,
//       cid: this.shortToken(asset.encrypted_cid),
//     });

//     const encryptedBuf = await this.ipfsService.getFromIpfs(asset.encrypted_cid);
//     console.log("[CertificateController] view:ipfs-fetch:done", {
//       shareToken: this.shortToken(shareToken),
//       assetId: asset.asset_id,
//       bytes: encryptedBuf.byteLength,
//       durationMs: Date.now() - startedAt,
//     });

//     res.setHeader("Content-Type", "application/octet-stream");
//     res.setHeader(
//       "Content-Disposition",
//       `inline; filename="${asset.title || "certificate"}.enc"`,
//     );
//     res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
//     res.setHeader("X-Certificate-Chain-Valid", "true");
//     res.setHeader("X-Certificate-Requires-Unwrap", asset.wrapped_key ? "true" : "false");
//     if (asset.type) {
//       res.setHeader("X-Certificate-Content-Type", asset.type);
//     }

//     return res.send(encryptedBuf);
//   }

//   @Get(":assetId/generate-share-link")
//   async generateShareLink(
//     @Req() req: Request,
//     @Param("assetId") assetId: string,
//   ): Promise<{ share_link: string; share_token: string }> {
//     const shareToken = await this.assetService.getOrCreateShareLink(assetId);
//     const shareLink = `${this.getAppBaseUrl(req)}/view/${shareToken}`;
//     return {
//       share_token: shareToken,
//       share_link: shareLink,
//     };
//   }

//   @Post(":assetId/bind-certificate")
//   async bindCertificateToAsset(
//     @Param("assetId") assetId: string,
//     @Body() body: BindCertificateRequestDto,
//   ): Promise<{ asset_id: string; certificate_id: string }> {
//     if (!body?.certificateId || !/^\d+$/.test(body.certificateId)) {
//       throw new BadRequestException("certificateId must be a numeric string");
//     }
//     const updated = await this.assetService.bindCertificateId(assetId, body.certificateId);
//     return {
//       asset_id: updated.asset_id,
//       certificate_id: updated.certificate_id!,
//     };
//   }

//   @Post(":assetId/notify-revoked")
//   async notifyRevoked(
//     @Param("assetId") assetId: string,
//   ): Promise<{ ok: boolean }> {
//     const asset = await this.assetService.getAssetById(assetId);
//     if (asset?.content_hash) {
//       this.certificates.invalidateVerificationCache(asset.content_hash);
//     }
//     return { ok: true };
//   }

//   @Get(":id/state")
//   async getCertificateState(
//     @Param("id") id: string,
//     @Query("block") block?: string,
//   ): Promise<CertificateStateDto> {
//     try {
//       const certId = BigInt(id);
//       const state = block
//         ? await this.certificates.getCertificateStateAtBlock(certId, Number(block))
//         : await this.certificates.getCertificateState(certId);
//       return { certificateId: id, state };
//     } catch (err: any) {
//       if (err.message === "InvalidInput") {
//         throw new BadRequestException(err.message);
//       }
//       throw err;
//     }
//   }

//   @Get(":id/valid")
//   async isCertificateValid(
//     @Param("id") id: string,
//     @Query("block") block?: string,
//   ): Promise<{ certificateId: string; valid: boolean }> {
//     try {
//       const certId = BigInt(id);
//       const valid = block
//         ? await this.certificates.isCertificateValidAtBlock(certId, Number(block))
//         : await this.certificates.isCertificateValid(certId);
//       return { certificateId: id, valid };
//     } catch (err: any) {
//       if (err.message === "InvalidInput") {
//         throw new BadRequestException(err.message);
//       }
//       throw err;
//     }
//   }

//   private normalizeWalletAddress(walletAddress: string): string {
//     if (!walletAddress || !isAddress(walletAddress)) {
//       throw new BadRequestException("Valid wallet address is required");
//     }
//     return walletAddress.toLowerCase();
//   }

//   private async requireAssetByShareToken(shareToken: string): Promise<Asset> {
//     console.log("[CertificateController] asset:lookup:start", {
//       shareToken: this.shortToken(shareToken),
//     });
//     const asset = await this.assetService.getAssetByShareToken(shareToken);
//     if (!asset) {
//       console.warn("[CertificateController] asset:lookup:not-found", {
//         shareToken: this.shortToken(shareToken),
//       });
//       throw new BadRequestException("Certificate not found or invalid share link");
//     }
//     console.log("[CertificateController] asset:lookup:hit", {
//       shareToken: this.shortToken(shareToken),
//       assetId: asset.asset_id,
//       cid: this.shortToken(asset.encrypted_cid || undefined),
//       hasWrappedKey: !!asset.wrapped_key,
//       hasContentHash: !!asset.content_hash,
//     });
//     return asset;
//   }

//   private async verifyAssetOnChain(asset: Asset): Promise<CommitmentVerification> {
//     if (!asset.content_hash) {
//       throw new ForbiddenException("Certificate has no on-chain commitment hash");
//     }
//     const startedAt = Date.now();
//     console.log("[CertificateController] chain:verify:start", {
//       assetId: asset.asset_id,
//       contentHash: this.shortToken(asset.content_hash),
//     });
//     if (asset.certificate_id) {
//       const fastPathStartedAt = Date.now();
//       const fastVerification = await this.withTimeout(
//         this.certificates.verifyCommitmentHashByCertificateId(
//           asset.content_hash,
//           asset.certificate_id,
//         ),
//         this.chainVerifyTimeoutMs,
//       );
//       if (fastVerification.valid) {
//         console.log("[CertificateController] chain:verify:ok:direct", {
//           assetId: asset.asset_id,
//           contentHash: this.shortToken(asset.content_hash),
//           certificateId: fastVerification.activeCertificateId,
//           durationMs: Date.now() - fastPathStartedAt,
//         });
//         return fastVerification;
//       }
//       console.warn("[CertificateController] chain:verify:direct-miss:fallback", {
//         assetId: asset.asset_id,
//         certificateId: asset.certificate_id,
//       });
//     }

//     const scanPromise = this.certificates.verifyCommitmentHash(asset.content_hash);
//     if (!asset.certificate_id) {
//       void scanPromise
//         .then(async (result) => {
//           if (!result.valid || !result.activeCertificateId) {
//             return;
//           }
//           try {
//             await this.assetService.bindCertificateId(asset.asset_id, result.activeCertificateId);
//             console.log("[CertificateController] chain:verify:bound-certificate:bg", {
//               assetId: asset.asset_id,
//               certificateId: result.activeCertificateId,
//             });
//           } catch (error) {
//             console.warn("[CertificateController] chain:verify:bind-failed:bg", {
//               assetId: asset.asset_id,
//               certificateId: result.activeCertificateId,
//               error: error instanceof Error ? error.message : String(error),
//             });
//           }
//         })
//         .catch(() => {
//           // No-op; normal error handling is done by request flow.
//         });
//     }

//     const verification = await this.withTimeout(
//       scanPromise,
//       this.chainVerifyTimeoutMs,
//     );
//     if (!verification.valid) {
//       console.warn("[CertificateController] chain:verify:invalid", {
//         assetId: asset.asset_id,
//         contentHash: this.shortToken(asset.content_hash),
//         matches: verification.matches.length,
//       });
//       throw new ForbiddenException("Certificate is not valid on-chain");
//     }

//     console.log("[CertificateController] chain:verify:ok", {
//       assetId: asset.asset_id,
//       contentHash: this.shortToken(asset.content_hash),
//       certificateId: verification.activeCertificateId,
//       matches: verification.matches.length,
//       durationMs: Date.now() - startedAt,
//     });
//     return verification;
//   }

//   private assertWalletCanDecrypt(asset: Asset, walletAddress: string): void {
//     const authorized = [asset.owner_id, asset.assigned_nominee_id]
//       .filter((value): value is string => !!value)
//       .some((value) => value.toLowerCase() === walletAddress);
//     if (!authorized) {
//       throw new ForbiddenException("Wallet is not authorized to decrypt this certificate");
//     }
//   }

//   private buildShareAccessMessage(params: {
//     shareToken: string;
//     walletAddress: string;
//     nonce: string;
//     expiresAtMs: number;
//   }): string {
//     return [
//       "Certisure Wallet Key Access",
//       `Share Token: ${params.shareToken}`,
//       `Wallet: ${params.walletAddress}`,
//       `Nonce: ${params.nonce}`,
//       `Expires At: ${new Date(params.expiresAtMs).toISOString()}`,
//       "Action: Unwrap certificate key",
//     ].join("\n");
//   }

//   private createSignedChallenge(challenge: ShareAccessChallenge): string {
//     const payload = Buffer.from(JSON.stringify(challenge)).toString("base64url");
//     const signature = createHmac("sha256", this.challengeSecret)
//       .update(payload)
//       .digest("base64url");
//     return `${payload}.${signature}`;
//   }

//   private verifySignedChallenge(token: string): ShareAccessChallenge {
//     const [payload, signature] = token.split(".");
//     if (!payload || !signature) {
//       throw new UnauthorizedException("Malformed challenge token");
//     }

//     const expected = createHmac("sha256", this.challengeSecret)
//       .update(payload)
//       .digest("base64url");

//     const expectedBuf = Buffer.from(expected);
//     const signatureBuf = Buffer.from(signature);
//     if (
//       expectedBuf.length !== signatureBuf.length ||
//       !timingSafeEqual(expectedBuf, signatureBuf)
//     ) {
//       throw new UnauthorizedException("Invalid challenge signature");
//     }

//     try {
//       const parsed = JSON.parse(
//         Buffer.from(payload, "base64url").toString("utf8"),
//       ) as ShareAccessChallenge;
//       if (
//         !parsed.shareToken ||
//         !parsed.walletAddress ||
//         !parsed.nonce ||
//         !parsed.message ||
//         !parsed.expiresAtMs
//       ) {
//         throw new Error("invalid");
//       }
//       return parsed;
//     } catch {
//       throw new UnauthorizedException("Invalid challenge payload");
//     }
//   }

//   private getAppBaseUrl(req?: Request): string {
//     const origin = req?.headers.origin;
//     if (typeof origin === "string" && origin.trim()) {
//       return origin.replace(/\/+$/, "");
//     }
//     const forwardedProto = req?.headers["x-forwarded-proto"] as string | undefined;
//     const proto = forwardedProto || req?.protocol || "http";
//     const forwardedHost = req?.headers["x-forwarded-host"] as string | undefined;
//     const host = forwardedHost || (req?.headers.host as string | undefined);
//     if (host) {
//       return `${proto}://${host}`.replace(/\/+$/, "");
//     }
//     return (process.env.APP_URL || "http://localhost:5173").replace(/\/+$/, "");
//   }

//   private shortToken(value: string | null | undefined): string {
//     if (!value) return "n/a";
//     if (value.length <= 12) return value;
//     return `${value.slice(0, 6)}...${value.slice(-4)}`;
//   }

//   private async withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
//     let timeoutHandle: NodeJS.Timeout | null = null;
//     const timeoutPromise = new Promise<never>((_, reject) => {
//       timeoutHandle = setTimeout(() => {
//         reject(
//           new ServiceUnavailableException(
//             "Certificate verification timed out. Please retry.",
//           ),
//         );
//       }, timeoutMs);
//     });
//     try {
//       return await Promise.race([promise, timeoutPromise]);
//     } finally {
//       if (timeoutHandle) {
//         clearTimeout(timeoutHandle);
//       }
//     }
//   }
// }















import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  GoneException,
  NotFoundException,
  Param,
  Post,
  Query,
  Req,
  ServiceUnavailableException,
  UnauthorizedException,
  Res,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createHmac, randomBytes, timingSafeEqual, createDecipheriv } from "crypto";
import { isAddress, verifyMessage } from "ethers";
import { Request, Response } from "express";
import { Asset } from "../assets/asset.entity";
import { AssetService } from "../assets/asset.service";
import { CommitmentVerification, CertificateRegistryService } from "../ethereum/contracts/certificate-registry.service";
import { IpfsService } from "../ipfs/ipfs.service";
import { CertificateService } from "./certificate.service";
import { Certificate } from "./certificate.entity";

class CertificateStateDto {
  certificateId: string;
  state: number;
}

class CertificateDto {
  id: string;
  hash: string;
  state: number;
}

interface CertificateWithShareLink {
  asset_id: string;
  title: string;
  encrypted_cid: string | null;
  created_at: string;
  type: string | null;
  share_token: string | null;
  share_link: string | null;
}

interface PublicCertificateDto extends CertificateWithShareLink {
  chain_verification: {
    commitment_hash: string;
    valid: boolean;
    certificate_id: string | null;
    checked_at: string;
  };
  requires_wallet_unwrap: boolean;
}

class KeyAccessChallengeRequestDto {
  walletAddress!: string;
}

class KeyAccessChallengeResponseDto {
  nonce!: string;
  message!: string;
  expiresAt!: string;
}

class KeyUnwrapRequestDto {
  walletAddress!: string;
  nonce!: string;
  signature!: string;
}

class KeyUnwrapResponseDto {
  wrapped_key!: string;
}

class BindCertificateRequestDto {
  certificateId!: string;
}

class CreateCertificateRecordDto {
  asset_id?: string | null;
  metadata!: Record<string, unknown>;
}

interface ShareAccessChallenge {
  shareToken: string;
  walletAddress: string;
  nonce: string;
  message: string;
  expiresAtMs: number;
}

@Controller("certificates")
export class CertificateController {
  private readonly challengeTtlMs = 5 * 60 * 1000;
  private readonly challengeSecret: string;
  private readonly chainVerifyTimeoutMs: number;

  constructor(
    private readonly certificates: CertificateRegistryService,
    private readonly assetService: AssetService,
    private readonly ipfsService: IpfsService,
    private readonly certificateService: CertificateService,
    config: ConfigService,
  ) {
    this.challengeSecret =
      config.get<string>("SHARE_CHALLENGE_SECRET") ||
      config.get<string>("JWT_SECRET") ||
      "dev-share-challenge-secret";
    const configuredVerifyTimeoutMs = Number(
      config.get<string>("CERTIFICATE_VERIFY_TIMEOUT_MS") || 10_000,
    );
    this.chainVerifyTimeoutMs =
      Number.isFinite(configuredVerifyTimeoutMs) && configuredVerifyTimeoutMs > 0
        ? Math.floor(configuredVerifyTimeoutMs)
        : 10_000;
  }

  // ─── POST /certificates/record ───────────────────────────────────────────
  @Post("record")
  async createCertificateRecord(
    @Body() body: CreateCertificateRecordDto,
  ): Promise<Certificate> {
    if (!body.metadata || typeof body.metadata !== "object" || Array.isArray(body.metadata)) {
      throw new BadRequestException("metadata must be a non-null object");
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
      asset_id: body.asset_id ?? null,
      metadata: body.metadata,
    });
  }

  // ─── GET /certificates ───────────────────────────────────────────────────
  @Get()
  async getAllCertificates(): Promise<CertificateDto[]> {
    const certs = await this.certificates.getAllCertificates();
    return certs.map((cert) => ({
      id: cert.id.toString(),
      hash: cert.hash,
      state: cert.state,
    }));
  }

  // ─── GET /certificates/my ────────────────────────────────────────────────
  @Get("my")
  async getUserCertificates(
    @Req() req: Request,
    @Query("wallet") wallet: string,
    @Query("email") email?: string,
  ): Promise<CertificateWithShareLink[]> {
    if (!wallet) {
      throw new BadRequestException("Wallet address is required");
    }
    const byWallet = await this.assetService.getAssetsByOwner(wallet);
    const byEmail = email
      ? await this.assetService.getAssetsByRecipientEmail(email)
      : [];
    const seen = new Set<string>();
    const assets = [...byWallet, ...byEmail].filter((a) => {
      if (seen.has(a.asset_id)) return false;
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
      certificate_id: (asset as any).certificate_id || null,
    }));
  }

  // ─── GET /certificates/public/:shareToken ────────────────────────────────
  // ✅ Chain verification is best-effort and NEVER blocks the response
  @Get("public/:shareToken")
  async getPublicCertificate(
    @Req() req: Request,
    @Param("shareToken") shareToken: string,
  ): Promise<PublicCertificateDto> {
    const asset = await this.requireAssetByShareToken(shareToken);

    // Fire chain verify in background — don't await, don't block
    let verification: CommitmentVerification | null = null;
    try {
      verification = await this.withTimeout(
        this.tryVerifyAssetOnChain(asset),
        this.chainVerifyTimeoutMs,
      );
    } catch (err) {
      console.warn(
        "[CertificateController] chain verify failed (non-blocking)",
        err instanceof Error ? err.message : err,
      );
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
        commitment_hash: verification?.commitmentHash ?? asset.content_hash ?? "",
        valid: verification?.valid ?? false,
        certificate_id:
          verification?.activeCertificateId ?? (asset as any).certificate_id ?? null,
        checked_at: new Date().toISOString(),
      },
    };
  }

  // ─── GET /certificates/view/:shareToken ──────────────────────────────────
  // ✅ NO chain verification — just fetch from IPFS and decrypt, like the old controller
  @Get("view/:shareToken")
  async viewCertificate(
    @Param("shareToken") shareToken: string,
    @Res() res: Response,
  ) {
    console.log(`[viewCertificate] Loading asset for token: ${shareToken}`);

    const asset = await this.requireAssetByShareToken(shareToken);

    if (!asset.encrypted_cid) {
      throw new NotFoundException("Certificate not found");
    }

    // Fetch from IPFS
    let encryptedBuf: Buffer;
    try {
      console.log(`[viewCertificate] Fetching from IPFS: ${asset.encrypted_cid}`);
      encryptedBuf = await this.ipfsService.getFromIpfs(asset.encrypted_cid);
      console.log(`[viewCertificate] Fetched ${encryptedBuf.byteLength} bytes`);
    } catch (err) {
      console.error("[viewCertificate] IPFS fetch failed:", err);
      throw err;
    }

    // Decrypt server-side
    let decrypted: Buffer;
    try {
      if (!asset.wrapped_key) {
        console.warn("[viewCertificate] No wrapped key, serving as-is");
        decrypted = encryptedBuf;
      } else {
        const wrappedKeyData = JSON.parse(
          Buffer.from(asset.wrapped_key, "base64").toString("utf-8"),
        );
        const rawKeyHex = wrappedKeyData.ciphertext.replace("sig_locked_", "");
        const rawKey = Buffer.from(rawKeyHex, "hex");

        const iv = encryptedBuf.subarray(0, 12);
        const ciphertextAndTag = encryptedBuf.subarray(12);
        const tag = ciphertextAndTag.subarray(ciphertextAndTag.length - 16);
        const ciphertext = ciphertextAndTag.subarray(0, ciphertextAndTag.length - 16);

        const decipher = createDecipheriv("aes-256-gcm", rawKey, iv);
        decipher.setAuthTag(tag);
        decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);

        console.log(`[viewCertificate] Decryption successful, size: ${decrypted.length}`);
      }
    } catch (err) {
      console.error("[viewCertificate] Decryption failed:", err);
      throw new NotFoundException(
        "Certificate content not available or decryption failed",
      );
    }

    const contentType = asset.type || "application/pdf";
    res.setHeader("Content-Type", contentType);
    res.setHeader(
      "Content-Disposition",
      `inline; filename="${asset.title || "certificate"}"`,
    );
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");

    return res.send(decrypted);
  }

  // ─── POST /certificates/public/:shareToken/challenge ─────────────────────
  @Post("public/:shareToken/challenge")
  async issuePublicKeyAccessChallenge(
    @Param("shareToken") shareToken: string,
    @Body() body: KeyAccessChallengeRequestDto,
  ): Promise<KeyAccessChallengeResponseDto> {
    const walletAddress = this.normalizeWalletAddress(body.walletAddress);
    const asset = await this.requireAssetByShareToken(shareToken);

    if (!asset.wrapped_key) {
      throw new NotFoundException("Certificate has no wrapped decryption key");
    }

    this.assertWalletCanDecrypt(asset, walletAddress);

    const nonce = randomBytes(32).toString("hex");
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

  // ─── POST /certificates/public/:shareToken/unwrap-key ────────────────────
  @Post("public/:shareToken/unwrap-key")
  async unwrapPublicCertificateKey(
    @Param("shareToken") shareToken: string,
    @Body() body: KeyUnwrapRequestDto,
  ): Promise<KeyUnwrapResponseDto> {
    const walletAddress = this.normalizeWalletAddress(body.walletAddress);
    if (!body.nonce || !body.signature) {
      throw new BadRequestException("nonce and signature are required");
    }

    const challenge = this.verifySignedChallenge(body.nonce);
    if (challenge.shareToken !== shareToken) {
      throw new UnauthorizedException("Challenge scope mismatch");
    }
    if (challenge.walletAddress !== walletAddress) {
      throw new UnauthorizedException("Challenge wallet mismatch");
    }
    if (Date.now() > challenge.expiresAtMs) {
      throw new GoneException("Challenge expired");
    }

    let recoveredAddress = "";
    try {
      recoveredAddress = verifyMessage(challenge.message, body.signature).toLowerCase();
    } catch {
      throw new UnauthorizedException("Invalid signature");
    }
    if (recoveredAddress !== walletAddress) {
      throw new UnauthorizedException("Signature does not match wallet");
    }

    const asset = await this.requireAssetByShareToken(shareToken);
    if (!asset.wrapped_key) {
      throw new NotFoundException("Certificate has no wrapped decryption key");
    }

    this.assertWalletCanDecrypt(asset, walletAddress);

    return { wrapped_key: asset.wrapped_key };
  }

  // ─── GET /certificates/:assetId/generate-share-link ──────────────────────
  @Get(":assetId/generate-share-link")
  async generateShareLink(
    @Param("assetId") assetId: string,
  ): Promise<{ share_link: string; share_token: string }> {
    const shareToken = await this.assetService.getOrCreateShareLink(assetId);
    const shareLink = `${this.getFrontendBaseUrl()}/view/${shareToken}`;
    return { share_token: shareToken, share_link: shareLink };
  }

  // ─── POST /certificates/:assetId/bind-certificate ────────────────────────
  @Post(":assetId/bind-certificate")
  async bindCertificateToAsset(
    @Param("assetId") assetId: string,
    @Body() body: BindCertificateRequestDto,
  ): Promise<{ asset_id: string; certificate_id: string }> {
    if (!body?.certificateId || !/^\d+$/.test(body.certificateId)) {
      throw new BadRequestException("certificateId must be a numeric string");
    }
    const updated = await this.assetService.bindCertificateId(assetId, body.certificateId);
    return {
      asset_id: updated.asset_id,
      certificate_id: updated.certificate_id!,
    };
  }

  // ─── POST /certificates/:assetId/notify-revoked ──────────────────────────
  @Post(":assetId/notify-revoked")
  async notifyRevoked(@Param("assetId") assetId: string): Promise<{ ok: boolean }> {
    const asset = await this.assetService.getAssetById(assetId);
    if (asset?.content_hash) {
      this.certificates.invalidateVerificationCache(asset.content_hash);
    }
    return { ok: true };
  }

  // ─── GET /certificates/:id/state ─────────────────────────────────────────
  @Get(":id/state")
  async getCertificateState(
    @Param("id") id: string,
    @Query("block") block?: string,
  ): Promise<CertificateStateDto> {
    try {
      const certId = BigInt(id);
      const state = block
        ? await this.certificates.getCertificateStateAtBlock(certId, Number(block))
        : await this.certificates.getCertificateState(certId);
      return { certificateId: id, state };
    } catch (err: any) {
      if (err.message === "InvalidInput") throw new BadRequestException(err.message);
      throw err;
    }
  }

  // ─── GET /certificates/:id/valid ─────────────────────────────────────────
  @Get(":id/valid")
  async isCertificateValid(
    @Param("id") id: string,
    @Query("block") block?: string,
  ): Promise<{ certificateId: string; valid: boolean }> {
    try {
      const certId = BigInt(id);
      const valid = block
        ? await this.certificates.isCertificateValidAtBlock(certId, Number(block))
        : await this.certificates.isCertificateValid(certId);
      return { certificateId: id, valid };
    } catch (err: any) {
      if (err.message === "InvalidInput") throw new BadRequestException(err.message);
      throw err;
    }
  }

  // ─── Private helpers ──────────────────────────────────────────────────────

  /**
   * Frontend URL for share links.
   * Set FRONTEND_URL on Render to your React app's deployed URL.
   */
  private getFrontendBaseUrl(): string {
    return (
      process.env.FRONTEND_URL ||
      process.env.APP_URL ||
      "http://localhost:5173"
    ).replace(/\/+$/, "");
  }

  private normalizeWalletAddress(walletAddress: string): string {
    if (!walletAddress || !isAddress(walletAddress)) {
      throw new BadRequestException("Valid wallet address is required");
    }
    return walletAddress.toLowerCase();
  }

  private async requireAssetByShareToken(shareToken: string): Promise<Asset> {
    const asset = await this.assetService.getAssetByShareToken(shareToken);
    if (!asset) {
      throw new BadRequestException("Certificate not found or invalid share link");
    }
    return asset;
  }

  /**
   * Best-effort chain verification — never throws to callers that don't need it to be strict.
   */
  private async tryVerifyAssetOnChain(
    asset: Asset,
  ): Promise<CommitmentVerification | null> {
    if (!asset.content_hash) return null;

    try {
      const certificateId = (asset as any).certificate_id;
      if (certificateId) {
        const fast = await this.certificates.verifyCommitmentHashByCertificateId(
          asset.content_hash,
          certificateId,
        );
        if (fast.valid) return fast;
      }

      const scan = await this.certificates.verifyCommitmentHash(asset.content_hash);

      // Background: bind certificate id if found
      if (scan.valid && scan.activeCertificateId && !certificateId) {
        void this.assetService
          .bindCertificateId(asset.asset_id, scan.activeCertificateId)
          .catch(() => {});
      }

      return scan;
    } catch (err) {
      console.warn("[CertificateController] tryVerifyAssetOnChain failed", err instanceof Error ? err.message : err);
      return null;
    }
  }

  private assertWalletCanDecrypt(asset: Asset, walletAddress: string): void {
    const authorized = [asset.owner_id, asset.assigned_nominee_id]
      .filter((value): value is string => !!value)
      .some((value) => value.toLowerCase() === walletAddress);
    if (!authorized) {
      throw new ForbiddenException(
        "Wallet is not authorized to decrypt this certificate",
      );
    }
  }

  private buildShareAccessMessage(params: {
    shareToken: string;
    walletAddress: string;
    nonce: string;
    expiresAtMs: number;
  }): string {
    return [
      "Certisure Wallet Key Access",
      `Share Token: ${params.shareToken}`,
      `Wallet: ${params.walletAddress}`,
      `Nonce: ${params.nonce}`,
      `Expires At: ${new Date(params.expiresAtMs).toISOString()}`,
      "Action: Unwrap certificate key",
    ].join("\n");
  }

  private createSignedChallenge(challenge: ShareAccessChallenge): string {
    const payload = Buffer.from(JSON.stringify(challenge)).toString("base64url");
    const signature = createHmac("sha256", this.challengeSecret)
      .update(payload)
      .digest("base64url");
    return `${payload}.${signature}`;
  }

  private verifySignedChallenge(token: string): ShareAccessChallenge {
    const [payload, signature] = token.split(".");
    if (!payload || !signature) {
      throw new UnauthorizedException("Malformed challenge token");
    }
    const expected = createHmac("sha256", this.challengeSecret)
      .update(payload)
      .digest("base64url");
    const expectedBuf = Buffer.from(expected);
    const signatureBuf = Buffer.from(signature);
    if (
      expectedBuf.length !== signatureBuf.length ||
      !timingSafeEqual(expectedBuf, signatureBuf)
    ) {
      throw new UnauthorizedException("Invalid challenge signature");
    }
    try {
      const parsed = JSON.parse(
        Buffer.from(payload, "base64url").toString("utf8"),
      ) as ShareAccessChallenge;
      if (
        !parsed.shareToken ||
        !parsed.walletAddress ||
        !parsed.nonce ||
        !parsed.message ||
        !parsed.expiresAtMs
      ) {
        throw new Error("invalid");
      }
      return parsed;
    } catch {
      throw new UnauthorizedException("Invalid challenge payload");
    }
  }

  private shortToken(value: string | null | undefined): string {
    if (!value) return "n/a";
    if (value.length <= 12) return value;
    return `${value.slice(0, 6)}...${value.slice(-4)}`;
  }

  private async withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
    let timeoutHandle: NodeJS.Timeout | null = null;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutHandle = setTimeout(() => {
        reject(new ServiceUnavailableException("Certificate verification timed out."));
      }, timeoutMs);
    });
    try {
      return await Promise.race([promise, timeoutPromise]);
    } finally {
      if (timeoutHandle) clearTimeout(timeoutHandle);
    }
  }
}