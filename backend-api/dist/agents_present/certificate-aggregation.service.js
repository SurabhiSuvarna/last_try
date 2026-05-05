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
var CertificateAggregationService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.CertificateAggregationService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const certificate_entity_1 = require("../certificates/certificate.entity");
const asset_entity_1 = require("../assets/asset.entity");
const verification_entity_1 = require("../verifications/verification.entity");
const certificate_request_entity_1 = require("../certificate-requests/certificate-request.entity");
const asset_service_1 = require("../assets/asset.service");
const validation_discovery_service_1 = require("./validation-discovery.service");
let CertificateAggregationService = CertificateAggregationService_1 = class CertificateAggregationService {
    constructor(certRepo, assetRepo, verificationRepo, requestRepo, assetService, validationDiscovery) {
        this.certRepo = certRepo;
        this.assetRepo = assetRepo;
        this.verificationRepo = verificationRepo;
        this.requestRepo = requestRepo;
        this.assetService = assetService;
        this.validationDiscovery = validationDiscovery;
        this.logger = new common_1.Logger(CertificateAggregationService_1.name);
    }
    async getCertificate(id) {
        var _a, _b, _c, _d, _e;
        const asset = await this.assetRepo.findOne({ where: { asset_id: id } });
        if (asset) {
            const cert = await this.certRepo.findOne({ where: { id } });
            let issuerEmail = "";
            if (asset.request_id) {
                const req = await this.requestRepo.findOne({
                    where: { request_id: asset.request_id }
                });
                issuerEmail = (req === null || req === void 0 ? void 0 : req.issuer_email) || "";
            }
            return {
                asset_id: asset.asset_id,
                metadata: {
                    ...((cert === null || cert === void 0 ? void 0 : cert.metadata) || {}),
                    title: ((_a = cert === null || cert === void 0 ? void 0 : cert.metadata) === null || _a === void 0 ? void 0 : _a.title) || asset.title,
                    recipient: ((_b = cert === null || cert === void 0 ? void 0 : cert.metadata) === null || _b === void 0 ? void 0 : _b.recipient) || asset.recipient_email,
                    issuer: ((_c = cert === null || cert === void 0 ? void 0 : cert.metadata) === null || _c === void 0 ? void 0 : _c.issuer) || ((_d = cert === null || cert === void 0 ? void 0 : cert.metadata) === null || _d === void 0 ? void 0 : _d.issuerName) || issuerEmail,
                    date: ((_e = cert === null || cert === void 0 ? void 0 : cert.metadata) === null || _e === void 0 ? void 0 : _e.date) || asset.created_at.toISOString().split('T')[0],
                },
            };
        }
        const cert = await this.certRepo.findOne({ where: { id } });
        if (cert) {
            return {
                asset_id: cert.id,
                metadata: cert.metadata || {},
            };
        }
        const certByAssetId = await this.certRepo
            .createQueryBuilder("c")
            .where("c.asset_id = :id", { id })
            .getOne();
        if (certByAssetId) {
            return {
                asset_id: id,
                metadata: certByAssetId.metadata || {},
            };
        }
        this.logger.warn(`[getCertificate] No record found for id: ${id}`);
        return null;
    }
    findIssuerInDetails(details) {
        if (!Array.isArray(details))
            return null;
        const issuerEntry = details.find((d) => d &&
            typeof d === "object" &&
            typeof d.label === "string" &&
            /issuer|issued.by|organization|institution/i.test(d.label) &&
            typeof d.value === "string" &&
            d.value.trim().length > 0);
        return (issuerEntry === null || issuerEntry === void 0 ? void 0 : issuerEntry.value) || null;
    }
    normalizeTitleForKey(t) {
        if (!t)
            return "";
        const noExt = t.replace(/\.[a-z0-9]+$/i, "");
        return noExt
            .toLowerCase()
            .replace(/[_\-]+/g, " ")
            .replace(/\b\d{5,}\b/g, "")
            .replace(/[^a-z ]+/gi, " ")
            .replace(/\s+/g, " ")
            .trim();
    }
    titlesMatch(a, b) {
        return (this.normalizeTitleForKey(a) === this.normalizeTitleForKey(b) &&
            this.normalizeTitleForKey(a) !== "");
    }
    deriveIssuer(metadata, norm, issuerFromRequest) {
        const m = metadata || {};
        return ((norm === null || norm === void 0 ? void 0 : norm.issuer) ||
            m.issuer ||
            m.issuerName ||
            m.issuer_name ||
            m.issued_by ||
            m.issuedBy ||
            m.issuing_authority ||
            m.issuingAuthority ||
            m.organization ||
            m.organisation ||
            m.institution ||
            m.institute ||
            this.findIssuerInDetails(m.certificateDetails) ||
            this.findIssuerInDetails(m.details) ||
            issuerFromRequest ||
            "");
    }
    deriveDate(metadata, norm, fallback) {
        const m = metadata || {};
        return ((norm === null || norm === void 0 ? void 0 : norm.date) ||
            m.date ||
            m.issued_at ||
            m.issued_on ||
            m.issuedOn ||
            m.issue_date ||
            m.issueDate ||
            m.issuedDate ||
            m.awarded_on ||
            m.awardedOn ||
            fallback ||
            "");
    }
    async aggregateUserCertificates(userIdentifier) {
        var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m;
        if (userIdentifier) {
            this.logger.log(`Aggregating certificates for: ${userIdentifier}`);
        }
        else {
            this.logger.log("Aggregating all certificates");
        }
        const allCerts = await this.certRepo.find({
            order: { created_at: "DESC" },
        });
        const filteredCerts = userIdentifier
            ? allCerts.filter((cert) => {
                var _a;
                const m = cert.metadata || {};
                const recipient = (String((_a = m.recipient) !== null && _a !== void 0 ? _a : "")).toLowerCase();
                const identifier = userIdentifier.toLowerCase();
                return (recipient.includes(identifier) || identifier.includes(recipient));
            })
            : allCerts;
        const allAssets = userIdentifier
            ? await this.assetRepo.find({
                where: [
                    { owner_id: userIdentifier },
                    { recipient_email: userIdentifier },
                ],
                order: { created_at: "DESC" },
            })
            : await this.assetRepo.find({ order: { created_at: "DESC" } });
        const assetIds = allAssets.map((a) => a.asset_id);
        const requestIdsFromAssets = allAssets
            .map((a) => a.request_id)
            .filter((id) => !!id);
        const recipientEmails = [
            ...new Set(allAssets
                .map((a) => a.recipient_email)
                .filter((e) => !!e)),
        ];
        if (userIdentifier)
            recipientEmails.push(userIdentifier);
        const uniqueEmails = [...new Set(recipientEmails)];
        let allVerifications = [];
        if (assetIds.length > 0 || uniqueEmails.length > 0) {
            const vqb = this.verificationRepo.createQueryBuilder("v");
            const vConds = [];
            if (assetIds.length > 0)
                vConds.push("v.asset_id IN (:...assetIds)");
            if (uniqueEmails.length > 0)
                vConds.push("v.requester_email IN (:...uniqueEmails)");
            allVerifications = await vqb
                .where(vConds.join(" OR "), { assetIds, uniqueEmails })
                .getMany();
        }
        let allRequests = [];
        if (requestIdsFromAssets.length > 0 || assetIds.length > 0 || uniqueEmails.length > 0) {
            const rqb = this.requestRepo.createQueryBuilder("r");
            const rConds = [];
            if (requestIdsFromAssets.length > 0)
                rConds.push("r.request_id IN (:...requestIdsFromAssets)");
            if (assetIds.length > 0)
                rConds.push("r.asset_id IN (:...assetIds)");
            if (uniqueEmails.length > 0)
                rConds.push("r.requester_email IN (:...uniqueEmails)");
            allRequests = await rqb
                .where(rConds.join(" OR "), { requestIdsFromAssets, assetIds, uniqueEmails })
                .getMany();
        }
        const verificationByAssetId = new Map(allVerifications
            .filter((v) => v.asset_id)
            .map((v) => [v.asset_id, v]));
        const verificationsByEmail = new Map();
        for (const v of allVerifications) {
            if (v.requester_email) {
                const list = verificationsByEmail.get(v.requester_email) || [];
                list.push(v);
                verificationsByEmail.set(v.requester_email, list);
            }
        }
        const requestByRequestId = new Map(allRequests.map((r) => [r.request_id, r]));
        const requestByAssetId = new Map(allRequests.filter((r) => r.asset_id).map((r) => [r.asset_id, r]));
        const requestsByEmail = new Map();
        for (const r of allRequests) {
            if (!r.requester_email || r.status !== "APPROVED")
                continue;
            const list = requestsByEmail.get(r.requester_email) || [];
            list.push(r);
            requestsByEmail.set(r.requester_email, list);
        }
        this.logger.log(`Found ${filteredCerts.length} metadata records and ${allAssets.length} assets`);
        const unifiedCerts = [];
        const assetDiscoveries = await Promise.all(allAssets.map((asset) => {
            var _a;
            const matchingCert = filteredCerts.find((c) => { var _a; return this.titlesMatch((_a = c.metadata) === null || _a === void 0 ? void 0 : _a.title, asset.title); });
            const metadata = (_a = matchingCert === null || matchingCert === void 0 ? void 0 : matchingCert.metadata) !== null && _a !== void 0 ? _a : {
                title: asset.title,
                recipient: asset.recipient_email || "User",
                issuer: "",
                date: asset.created_at.toISOString().split("T")[0],
            };
            return this.validationDiscovery
                .discoverValidations(metadata)
                .then((discovery) => ({ asset, metadata, discovery, matchingCert }));
        }));
        const consumedCertIds = new Set();
        for (const { asset, metadata, discovery, matchingCert } of assetDiscoveries) {
            if (matchingCert) {
                consumedCertIds.add(matchingCert.id);
            }
            const verification = (_a = verificationByAssetId.get(asset.asset_id)) !== null && _a !== void 0 ? _a : (asset.recipient_email
                ? (verificationsByEmail.get(asset.recipient_email) || []).find((v) => !v.asset_id || v.asset_id === asset.asset_id)
                : undefined);
            const isVerified = (verification === null || verification === void 0 ? void 0 : verification.status) === "VERIFIED";
            let relatedRequest = (_c = (_b = (asset.request_id ? requestByRequestId.get(asset.request_id) : null)) !== null && _b !== void 0 ? _b : requestByAssetId.get(asset.asset_id)) !== null && _c !== void 0 ? _c : null;
            if (!relatedRequest && asset.recipient_email) {
                const emailRequests = requestsByEmail.get(asset.recipient_email) || [];
                if (emailRequests.length === 1) {
                    relatedRequest = emailRequests[0];
                }
                else if (emailRequests.length > 1) {
                    const assetTitle = this.normalizeTitleForKey(asset.title);
                    relatedRequest =
                        (_d = emailRequests.find((r) => {
                            const desc = (r.description || "").toLowerCase();
                            return assetTitle.split(" ").some((word) => word.length > 3 && desc.includes(word));
                        })) !== null && _d !== void 0 ? _d : emailRequests[0];
                }
            }
            const issuerFromRequest = (_e = relatedRequest === null || relatedRequest === void 0 ? void 0 : relatedRequest.issuer_email) !== null && _e !== void 0 ? _e : null;
            const relatedRequestStatus = (_f = relatedRequest === null || relatedRequest === void 0 ? void 0 : relatedRequest.status) !== null && _f !== void 0 ? _f : null;
            const norm = discovery.normalized || {};
            const derivedIssuer = this.deriveIssuer(metadata, norm, issuerFromRequest);
            const issuerPresent = typeof derivedIssuer === "string" && derivedIssuer.trim().length > 0;
            const derivedDate = this.deriveDate(metadata, norm, asset.created_at.toISOString().split("T")[0]);
            const isEmployment = (discovery.certificate_type || "").toLowerCase() === "employment";
            const companyVerified = issuerPresent;
            const institutionVerified = issuerPresent;
            const verificationApproved = (verification === null || verification === void 0 ? void 0 : verification.status) === "VERIFIED";
            const requestCompleted = relatedRequestStatus === "APPROVED";
            this.logger.debug(`[EmployerCheck] asset=${asset.asset_id} title="${asset.title}" ` +
                `type=${discovery.certificate_type} ` +
                `verificationStatus=${(_g = verification === null || verification === void 0 ? void 0 : verification.status) !== null && _g !== void 0 ? _g : "NOT FOUND"} ` +
                `verificationAssetId=${(_h = verification === null || verification === void 0 ? void 0 : verification.asset_id) !== null && _h !== void 0 ? _h : "none"} ` +
                `requestStatus=${relatedRequestStatus !== null && relatedRequestStatus !== void 0 ? relatedRequestStatus : "NOT FOUND"} ` +
                `requestId=${(_j = relatedRequest === null || relatedRequest === void 0 ? void 0 : relatedRequest.request_id) !== null && _j !== void 0 ? _j : "none"} ` +
                `verificationApproved=${verificationApproved} requestCompleted=${requestCompleted}`);
            const employerVerified = isEmployment
                ? !!(verificationApproved || requestCompleted)
                : false;
            const hasRecipient = !!(norm.recipient || asset.recipient_email);
            let shareLink = null;
            try {
                shareLink = await this.assetService.getOrCreateShareLink(asset.asset_id);
            }
            catch {
                shareLink = asset.share_token || null;
            }
            unifiedCerts.push({
                id: asset.asset_id,
                type: discovery.certificate_type || "unknown",
                title: norm.title || asset.title || "Untitled Certificate",
                issuer: derivedIssuer,
                recipient: norm.recipient || asset.recipient_email || "Unknown Recipient",
                date: derivedDate,
                description: norm.description || "",
                required_validations: discovery.required_validations || [],
                validation_results: {
                    "Institution Verification": institutionVerified,
                    "Authority Verification": institutionVerified,
                    "Organizer Verification": institutionVerified,
                    "Company Verification": companyVerified,
                    "Employer Verification": employerVerified,
                    "Identity Verification": hasRecipient,
                },
                raw_metadata: metadata,
                created_at: asset.created_at,
                is_verified: isVerified,
                share_link: shareLink,
                asset_owner_id: (_k = asset.owner_id) !== null && _k !== void 0 ? _k : null,
                asset_recipient_email: (_l = asset.recipient_email) !== null && _l !== void 0 ? _l : null,
                asset_request_id: (_m = asset.request_id) !== null && _m !== void 0 ? _m : null,
                metadata_source: matchingCert ? "certificate" : "asset",
                institution_verified: institutionVerified,
                company_verified: companyVerified,
                employer_verified: employerVerified,
            });
        }
        const remainingCerts = filteredCerts.filter((c) => !consumedCertIds.has(c.id));
        const certDiscoveries = await Promise.all(remainingCerts.map((cert) => this.validationDiscovery
            .discoverValidations(cert.metadata || {})
            .then((discovery) => ({ cert, discovery }))));
        for (const { cert, discovery } of certDiscoveries) {
            const m = cert.metadata || {};
            const norm = discovery.normalized || {};
            const derivedIssuer = this.deriveIssuer(m, norm);
            const issuerPresent = typeof derivedIssuer === "string" && derivedIssuer.trim().length > 0;
            const derivedDate = this.deriveDate(m, norm);
            const isEmployment = (discovery.certificate_type || m.type || "")
                .toString()
                .toLowerCase() === "employment";
            const companyVerified = issuerPresent;
            const employerVerified = false;
            const hasRecipient = !!(norm.recipient || m.recipient);
            unifiedCerts.push({
                id: cert.id,
                type: discovery.certificate_type || m.type || "unknown",
                title: norm.title || m.title || m.name || "Untitled Certificate",
                issuer: derivedIssuer,
                recipient: norm.recipient || m.recipient || "Unknown Recipient",
                date: derivedDate,
                description: norm.description || m.description || "",
                required_validations: discovery.required_validations || [],
                validation_results: {
                    "Institution Verification": issuerPresent,
                    "Authority Verification": issuerPresent,
                    "Organizer Verification": issuerPresent,
                    "Company Verification": companyVerified,
                    "Employer Verification": employerVerified,
                    "Identity Verification": hasRecipient,
                },
                raw_metadata: m,
                created_at: cert.created_at,
                is_verified: false,
                share_link: null,
                metadata_source: "certificate",
                institution_verified: issuerPresent,
                company_verified: companyVerified,
                employer_verified: employerVerified,
            });
        }
        const pickScore = (c) => {
            let score = 0;
            if (c.share_link)
                score += 4;
            if (c.metadata_source === "asset")
                score += 2;
            if (c.is_verified)
                score += 1;
            return score;
        };
        const byKey = new Map();
        for (const cert of unifiedCerts) {
            const key = [
                this.normalizeTitleForKey(cert.title),
                (cert.recipient || "").toLowerCase(),
                (cert.date || "").slice(0, 10),
            ].join("|");
            const existing = byKey.get(key);
            if (!existing || pickScore(cert) > pickScore(existing)) {
                byKey.set(key, cert);
            }
        }
        const deduped = Array.from(byKey.values());
        return deduped.sort((a, b) => b.created_at.getTime() - a.created_at.getTime());
    }
};
exports.CertificateAggregationService = CertificateAggregationService;
exports.CertificateAggregationService = CertificateAggregationService = CertificateAggregationService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(certificate_entity_1.Certificate)),
    __param(1, (0, typeorm_1.InjectRepository)(asset_entity_1.Asset)),
    __param(2, (0, typeorm_1.InjectRepository)(verification_entity_1.Verification)),
    __param(3, (0, typeorm_1.InjectRepository)(certificate_request_entity_1.CertificateRequest)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        asset_service_1.AssetService,
        validation_discovery_service_1.ValidationDiscoveryService])
], CertificateAggregationService);
