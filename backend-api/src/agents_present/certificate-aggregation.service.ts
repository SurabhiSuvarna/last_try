
// import { Injectable, Logger } from "@nestjs/common";
// import { InjectRepository } from "@nestjs/typeorm";
// import { Repository, ILike } from "typeorm";
// import { Certificate } from "../certificates/certificate.entity";
// import { Asset } from "../assets/asset.entity";
// import { Verification } from "../verifications/verification.entity";
// import { CertificateRequest } from "../certificate-requests/certificate-request.entity";
// import { AssetService } from "../assets/asset.service";
// import { ValidationDiscoveryService } from "./validation-discovery.service";

// export interface UnifiedCredential {
//   id: string;
//   type: string;
//   title: string;
//   issuer: string;
//   recipient: string;
//   date: string;
//   description: string;
//   required_validations: string[];
//   raw_metadata: any;
//   created_at: Date;
//   is_verified: boolean;
//   share_link?: string | null;
//   asset_owner_id?: string | null;
//   asset_recipient_email?: string | null;
//   asset_request_id?: string | null;
//   metadata_source?: 'certificate' | 'asset';

//   institution_verified?: boolean;
//   company_verified?: boolean;
//   employer_verified?: boolean;

//   validation_results?: Record<string, boolean>;   // ← ADD THIS
// }

// @Injectable()
// export class CertificateAggregationService {
//   private readonly logger = new Logger(CertificateAggregationService.name);

//   constructor(
//     @InjectRepository(Certificate)
//     private readonly certRepo: Repository<Certificate>,
//     @InjectRepository(Asset)
//     private readonly assetRepo: Repository<Asset>,
//     @InjectRepository(Verification)
//     private readonly verificationRepo: Repository<Verification>,
//     @InjectRepository(CertificateRequest)
//     private readonly requestRepo: Repository<CertificateRequest>,
//     private readonly assetService: AssetService,
//     private readonly validationDiscovery: ValidationDiscoveryService,
//   ) {}

//   /**
//     * Collect all certificates for a user and produce a unified structure
//     * @param userIdentifier Optional name or email to filter certificates. If omitted, returns all.
//     */



// async getCertificate(id: string) {
//   // Path 1 — look in assets table by asset_id (most common)
//   const asset = await this.assetRepo.findOne({ where: { asset_id: id } });
//   if (asset) {
//     const cert = await this.certRepo.findOne({ where: { id } });

//     let issuerEmail = "";
//    if ((asset as any).request_id) {
//   const req = await this.requestRepo.findOne({
//     where: { request_id: (asset as any).request_id }
//   });
//       issuerEmail = req?.issuer_email || "";
//     }

//     return {
//       asset_id: asset.asset_id,
//       metadata: {
//         ...(cert?.metadata || {}),
//         title: cert?.metadata?.title || asset.title,
//         recipient: cert?.metadata?.recipient || asset.recipient_email,
//         issuer: cert?.metadata?.issuer || cert?.metadata?.issuerName || issuerEmail,
//         date: cert?.metadata?.date || asset.created_at.toISOString().split('T')[0],
//       },
//     };
//   }

//   // Path 2 — look in certificates table by id
//   const cert = await this.certRepo.findOne({ where: { id } });
//   if (cert) {
//     return {
//       asset_id: cert.id,
//       metadata: cert.metadata || {},
//     };
//   }

//   // Path 3 — look in certificates table by asset_id field
//   // Path 3 — look in certificates table by asset_id field using query builder
// const certByAssetId = await this.certRepo
//   .createQueryBuilder("c")
//   .where("c.asset_id = :id", { id })
//   .getOne();
// if (certByAssetId) {
//   return {
//     asset_id: id,
//     metadata: certByAssetId.metadata || {},
//   };
// }

//   // Nothing found — return null so controller can handle it
//   this.logger.warn(`[getCertificate] No record found for id: ${id}`);
//   return null;
// }
  
 
//   // FIX #1: Extracted duplicated helper into a single private class method
//   private findIssuerInDetails(details: any[]): string | null {
//     if (!Array.isArray(details)) return null;
//     const issuerEntry = details.find(
//       (d: any) =>
//         d &&
//         typeof d === "object" &&
//         typeof d.label === "string" &&
//         /issuer|issued.by|organization|institution/i.test(d.label) &&
//         typeof d.value === "string" &&
//         d.value.trim().length > 0
//     );
//     return issuerEntry?.value || null;
//   }

//   private normalizeTitleForKey(t: string | undefined | null): string {
//     if (!t) return "";
//     const noExt = t.replace(/\.[a-z0-9]+$/i, "");
//     return noExt
//       .toLowerCase()
//       .replace(/[_\-]+/g, " ")
//       .replace(/\b\d{5,}\b/g, "")   // strip long numeric tokens (timestamps, upload IDs)
//       .replace(/[^a-z ]+/gi, " ")
//       .replace(/\s+/g, " ")
//       .trim();
//   }

//   // FIX #7 & #12: Reuse normalizeTitleForKey for asset<->cert matching
//   private titlesMatch(a: string | undefined | null, b: string | undefined | null): boolean {
//     return (
//       this.normalizeTitleForKey(a) === this.normalizeTitleForKey(b) &&
//       this.normalizeTitleForKey(a) !== ""
//     );
//   }

//   private deriveIssuer(metadata: any, norm: any, issuerFromRequest?: string | null): string {
//     const m = metadata || {};
//     return (
//       norm?.issuer ||
//       m.issuer ||
//       m.issuerName ||
//       m.issuer_name ||
//       m.issued_by ||
//       m.issuedBy ||
//       m.issuing_authority ||
//       m.issuingAuthority ||
//       m.organization ||
//       m.organisation ||
//       m.institution ||
//       m.institute ||
//       this.findIssuerInDetails(m.certificateDetails) ||
//       this.findIssuerInDetails(m.details) ||
//       issuerFromRequest ||
//       ""
//     );
//   }

//   private deriveDate(metadata: any, norm: any, fallback?: string): string {
//     const m = metadata || {};
//     return (
//       norm?.date ||
//       m.date ||
//       m.issued_at ||
//       m.issued_on ||
//       m.issuedOn ||
//       m.issue_date ||
//       m.issueDate ||
//       m.issuedDate ||
//       m.awarded_on ||
//       m.awardedOn ||
//       fallback ||
//       ""
//     );
//   }

//   /**
//    * Collect all certificates for a user and produce a unified structure.
//    * @param userIdentifier Optional name or email to filter certificates. If omitted, returns all.
//    */
//   async aggregateUserCertificates(
//     userIdentifier?: string
//   ): Promise<UnifiedCredential[]> {
//     if (userIdentifier) {
//       this.logger.log(`Aggregating certificates for: ${userIdentifier}`);
//     } else {
//       this.logger.log("Aggregating all certificates");
//     }

//     // 1. Fetch from Certificate table (AI-extracted)
//     const allCerts = await this.certRepo.find({
//       order: { created_at: "DESC" },
//     });

//     const filteredCerts = userIdentifier
//       ? allCerts.filter((cert) => {
//           const m = cert.metadata || {};
//           const recipient = (m.recipient || "").toLowerCase();
//           const identifier = userIdentifier.toLowerCase();
//           return (
//             recipient.includes(identifier) || identifier.includes(recipient)
//           );
//         })
//       : allCerts;

//     // 2. Fetch from Asset table (actual files)
//     const allAssets = userIdentifier
//       ? await this.assetRepo.find({
//           where: [
//             { owner_id: userIdentifier },
//             { recipient_email: userIdentifier },
//           ],
//           order: { created_at: "DESC" },
//         })
//       : await this.assetRepo.find({ order: { created_at: "DESC" } });

//     const assetIds = allAssets.map((a) => a.asset_id);

//     // Collect request_ids stored on assets (set when asset was created from a request)
//     const requestIdsFromAssets = allAssets
//       .map((a) => a.request_id)
//       .filter((id): id is string => !!id);

//     // Collect all recipient emails for fallback lookups
//     const recipientEmails = [
//       ...new Set(
//         allAssets
//           .map((a) => a.recipient_email)
//           .filter((e): e is string => !!e)
//       ),
//     ];
//     if (userIdentifier) recipientEmails.push(userIdentifier);
//     const uniqueEmails = [...new Set(recipientEmails)];

//     // Fetch verifications:
//     //   - by asset_id (direct link)
//     //   - OR by requester_email (uploaded certs where asset_id may not be set on verification row)
//     let allVerifications: any[] = [];
//     if (assetIds.length > 0 || uniqueEmails.length > 0) {
//       const vqb = this.verificationRepo.createQueryBuilder("v");
//       const vConds: string[] = [];
//       if (assetIds.length > 0) vConds.push("v.asset_id IN (:...assetIds)");
//       if (uniqueEmails.length > 0) vConds.push("v.requester_email IN (:...uniqueEmails)");
//       allVerifications = await vqb
//         .where(vConds.join(" OR "), { assetIds, uniqueEmails })
//         .getMany();
//     }

//     // Fetch requests:
//     //   1. By request_id on the asset row
//     //   2. By asset_id written back onto the request row after fulfillment
//     //   3. By requester_email as last-resort (catches requests with no asset linkage yet)
//     let allRequests: any[] = [];
//     if (requestIdsFromAssets.length > 0 || assetIds.length > 0 || uniqueEmails.length > 0) {
//       const rqb = this.requestRepo.createQueryBuilder("r");
//       const rConds: string[] = [];
//       if (requestIdsFromAssets.length > 0) rConds.push("r.request_id IN (:...requestIdsFromAssets)");
//       if (assetIds.length > 0) rConds.push("r.asset_id IN (:...assetIds)");
//       if (uniqueEmails.length > 0) rConds.push("r.requester_email IN (:...uniqueEmails)");
//       allRequests = await rqb
//         .where(rConds.join(" OR "), { requestIdsFromAssets, assetIds, uniqueEmails })
//         .getMany();
//     }

//     // Build lookup maps for O(1) access
//     const verificationByAssetId = new Map(
//       allVerifications
//         .filter((v) => v.asset_id)
//         .map((v) => [v.asset_id, v])
//     );
//     // Fallback: index verifications by requester_email for assets with no asset_id on the row
//     const verificationsByEmail = new Map<string, any[]>();
//     for (const v of allVerifications) {
//       if (v.requester_email) {
//         const list = verificationsByEmail.get(v.requester_email) || [];
//         list.push(v);
//         verificationsByEmail.set(v.requester_email, list);
//       }
//     }

//     const requestByRequestId = new Map(
//       allRequests.map((r) => [r.request_id, r])
//     );
//     const requestByAssetId = new Map(
//       allRequests.filter((r) => r.asset_id).map((r) => [r.asset_id, r])
//     );
//     // Fallback: index APPROVED requests by requester_email.
//     // Keep ALL approved requests per email so we can match by title later.
//     const requestsByEmail = new Map<string, any[]>();
//     for (const r of allRequests) {
//       if (!r.requester_email || r.status !== "APPROVED") continue;
//       const list = requestsByEmail.get(r.requester_email) || [];
//       list.push(r);
//       requestsByEmail.set(r.requester_email, list);
//     }

//     this.logger.log(
//       `Found ${filteredCerts.length} metadata records and ${allAssets.length} assets`
//     );

//     const unifiedCerts: UnifiedCredential[] = [];

//     // ── Process Assets (highest fidelity) ──────────────────────────────────

//     // FIX #8: Parallelize discoverValidations calls with Promise.all
//     const assetDiscoveries = await Promise.all(
//       allAssets.map((asset) => {
//         const matchingCert = filteredCerts.find((c) =>
//           this.titlesMatch(c.metadata?.title, asset.title)
//         );
//         const metadata = matchingCert?.metadata ?? {
//           title: asset.title,
//           recipient: asset.recipient_email || "User",
//           issuer: "",
//           date: asset.created_at.toISOString().split("T")[0],
//         };
//         return this.validationDiscovery
//           .discoverValidations(metadata)
//           .then((discovery) => ({ asset, metadata, discovery, matchingCert }));
//       })
//     );

//     // Track which cert indices have already been consumed by an asset match
//     const consumedCertIds = new Set<string>();

//     for (const { asset, metadata, discovery, matchingCert } of assetDiscoveries) {
//       if (matchingCert) {
//         consumedCertIds.add(matchingCert.id);
//       }

//       // Look up verification — try asset_id first, fall back to requester_email
//       const verification =
//         verificationByAssetId.get(asset.asset_id) ??
//         (asset.recipient_email
//           ? (verificationsByEmail.get(asset.recipient_email) || []).find(
//               (v) => !v.asset_id || v.asset_id === asset.asset_id
//             )
//           : undefined);
//       const isVerified = verification?.status === "VERIFIED";

//       // Look up related request — try all lookup paths in order of reliability:
//       //   1. asset.request_id → direct link (most reliable)
//       //   2. request.asset_id → written back by completeRequest()
//       //   3. requester_email + description keyword match → last resort for
//       //      requests approved via update() where asset_id was never written back
//       let relatedRequest: any =
//         (asset.request_id ? requestByRequestId.get(asset.request_id) : null) ??
//         requestByAssetId.get(asset.asset_id) ??
//         null;

//       if (!relatedRequest && asset.recipient_email) {
//         const emailRequests = requestsByEmail.get(asset.recipient_email) || [];
//         if (emailRequests.length === 1) {
//           // Only one approved request for this user — use it
//           relatedRequest = emailRequests[0];
//         } else if (emailRequests.length > 1) {
//           // Multiple requests — try to match by title keywords in description
//           const assetTitle = this.normalizeTitleForKey(asset.title);
//           relatedRequest =
//             emailRequests.find((r) => {
//               const desc = (r.description || "").toLowerCase();
//               // Check if any word from the normalized asset title appears in the description
//               return assetTitle.split(" ").some((word) => word.length > 3 && desc.includes(word));
//             }) ?? emailRequests[0]; // fall back to most recent if no keyword match
//         }
//       }

//       const issuerFromRequest: string | null =
//         (relatedRequest as any)?.issuer_email ?? null;
//       const relatedRequestStatus: string | null =
//         (relatedRequest as any)?.status ?? null;

//       const norm = discovery.normalized || {};
//       const derivedIssuer = this.deriveIssuer(metadata, norm, issuerFromRequest);
//       const issuerPresent =
//         typeof derivedIssuer === "string" && derivedIssuer.trim().length > 0;
//       const derivedDate = this.deriveDate(
//         metadata,
//         norm,
//         asset.created_at.toISOString().split("T")[0]
//       );

//       const isEmployment =
//         (discovery.certificate_type || "").toLowerCase() === "employment";

//       // Company Verification: issuer is present in metadata (same as institution logic)
//       const companyVerified = issuerPresent;
//       const institutionVerified = issuerPresent;

//       // Employer Verification:
//       //   - verification table row status === "VERIFIED"  (issuer verified an uploaded cert)
//       //   - OR request table row status === "APPROVED"    (issuer fulfilled the certificate request)
//       const verificationApproved = verification?.status === "VERIFIED";
//       const requestCompleted = relatedRequestStatus === "APPROVED";

//       this.logger.debug(
//         `[EmployerCheck] asset=${asset.asset_id} title="${asset.title}" ` +
//         `type=${discovery.certificate_type} ` +
//         `verificationStatus=${verification?.status ?? "NOT FOUND"} ` +
//         `verificationAssetId=${verification?.asset_id ?? "none"} ` +
//         `requestStatus=${relatedRequestStatus ?? "NOT FOUND"} ` +
//         `requestId=${relatedRequest?.request_id ?? "none"} ` +
//         `verificationApproved=${verificationApproved} requestCompleted=${requestCompleted}`
//       );

//       const employerVerified = isEmployment
//         ? !!(verificationApproved || requestCompleted)
//         : false;

//       const hasRecipient = !!(norm.recipient || asset.recipient_email);

//       let shareLink: string | null = null;
//       try {
//         shareLink = await this.assetService.getOrCreateShareLink(asset.asset_id);
//       } catch {
//         shareLink = asset.share_token || null;
//       }

//       unifiedCerts.push({
//         id: asset.asset_id,
//         type: discovery.certificate_type || "unknown",
//         title: norm.title || asset.title || "Untitled Certificate",
//         issuer: derivedIssuer,
//         recipient: norm.recipient || asset.recipient_email || "Unknown Recipient",
//         date: derivedDate,
//         description: norm.description || "",
//         required_validations: discovery.required_validations || [],
//         validation_results: {
//           "Institution Verification": institutionVerified,
//           "Authority Verification": institutionVerified,
//           "Organizer Verification": institutionVerified,
//           "Company Verification": companyVerified,
//           "Employer Verification": employerVerified,
//           "Identity Verification": hasRecipient,
//         },
//         raw_metadata: metadata,
//         created_at: asset.created_at,
//         is_verified: isVerified,
//         share_link: shareLink,
//         asset_owner_id: asset.owner_id ?? null,
//         asset_recipient_email: asset.recipient_email ?? null,
//         asset_request_id: asset.request_id ?? null,
//         metadata_source: matchingCert ? "certificate" : "asset",
//         institution_verified: institutionVerified,
//         company_verified: companyVerified,
//         employer_verified: employerVerified,
//       });
//     }

//     // ── Process remaining metadata-only records ─────────────────────────────

//     const remainingCerts = filteredCerts.filter(
//       (c) => !consumedCertIds.has(c.id)
//     );

//     // FIX #8: Parallelize discoverValidations for metadata-only certs too
//     const certDiscoveries = await Promise.all(
//       remainingCerts.map((cert) =>
//         this.validationDiscovery
//           .discoverValidations(cert.metadata || {})
//           .then((discovery) => ({ cert, discovery }))
//       )
//     );

//     for (const { cert, discovery } of certDiscoveries) {
//       const m = cert.metadata || {};
//       const norm = discovery.normalized || {};

//       const derivedIssuer = this.deriveIssuer(m, norm);
//       const issuerPresent =
//         typeof derivedIssuer === "string" && derivedIssuer.trim().length > 0;
//       const derivedDate = this.deriveDate(m, norm);

//       const isEmployment =
//         (discovery.certificate_type || m.type || "")
//           .toString()
//           .toLowerCase() === "employment";

//       // Company Verification: issuer present in metadata
//       const companyVerified = issuerPresent;

//       // Employer Verification: metadata-only records have no verification/request row,
//       // so employer cannot be confirmed — always false until an asset is linked.
//       const employerVerified = false;
//       const hasRecipient = !!(norm.recipient || m.recipient);

//       unifiedCerts.push({
//         id: cert.id,
//         type: discovery.certificate_type || m.type || "unknown",
//         title: norm.title || m.title || m.name || "Untitled Certificate",
//         issuer: derivedIssuer,
//         recipient: norm.recipient || m.recipient || "Unknown Recipient",
//         date: derivedDate,
//         description: norm.description || m.description || "",
//         required_validations: discovery.required_validations || [],
//         validation_results: {
//           "Institution Verification": issuerPresent,
//           "Authority Verification": issuerPresent,
//           "Organizer Verification": issuerPresent,
//           "Company Verification": companyVerified,
//           "Employer Verification": employerVerified,
//           "Identity Verification": hasRecipient,
//         },
//         raw_metadata: m,
//         created_at: cert.created_at,
//         is_verified: false,
//         share_link: null,
//         metadata_source: "certificate",
//         institution_verified: issuerPresent,
//         company_verified: companyVerified,
//         employer_verified: employerVerified,
//       });
//     }

//     // ── Deduplicate ─────────────────────────────────────────────────────────

//     const pickScore = (c: UnifiedCredential): number => {
//       let score = 0;
//       if (c.share_link) score += 4;
//       if (c.metadata_source === "asset") score += 2;
//       if (c.is_verified) score += 1;
//       return score;
//     };

//     // FIX #6: Include date in dedup key to prevent false collisions
//     const byKey = new Map<string, UnifiedCredential>();
//     for (const cert of unifiedCerts) {
//       const key = [
//         this.normalizeTitleForKey(cert.title),
//         (cert.recipient || "").toLowerCase(),
//         (cert.date || "").slice(0, 10), // YYYY-MM-DD only
//       ].join("|");

//       const existing = byKey.get(key);
//       if (!existing || pickScore(cert) > pickScore(existing)) {
//         byKey.set(key, cert);
//       }
//     }

//     const deduped = Array.from(byKey.values());
//     return deduped.sort(
//       (a, b) => b.created_at.getTime() - a.created_at.getTime()
//     );
//   }
// }






import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, ILike } from "typeorm";
import { Certificate } from "../certificates/certificate.entity";
import { Asset } from "../assets/asset.entity";
import { Verification } from "../verifications/verification.entity";
import { CertificateRequest } from "../certificate-requests/certificate-request.entity";
import { AssetService } from "../assets/asset.service";
import { ValidationDiscoveryService } from "./validation-discovery.service";

export interface UnifiedCredential {
  id: string;
  type: string;
  title: string;
  issuer: string;
  recipient: string;
  date: string;
  description: string;
  required_validations: string[];
  raw_metadata: any;
  created_at: Date;
  is_verified: boolean;
  share_link?: string | null;
  asset_owner_id?: string | null;
  asset_recipient_email?: string | null;
  asset_request_id?: string | null;
  metadata_source?: 'certificate' | 'asset';

  institution_verified?: boolean;
  company_verified?: boolean;
  employer_verified?: boolean;

  validation_results?: Record<string, boolean>;
}

@Injectable()
export class CertificateAggregationService {
  private readonly logger = new Logger(CertificateAggregationService.name);

  constructor(
    @InjectRepository(Certificate)
    private readonly certRepo: Repository<Certificate>,
    @InjectRepository(Asset)
    private readonly assetRepo: Repository<Asset>,
    @InjectRepository(Verification)
    private readonly verificationRepo: Repository<Verification>,
    @InjectRepository(CertificateRequest)
    private readonly requestRepo: Repository<CertificateRequest>,
    private readonly assetService: AssetService,
    private readonly validationDiscovery: ValidationDiscoveryService,
  ) {}

  async getCertificate(id: string) {
    // Path 1 — look in assets table by asset_id (most common)
    const asset = await this.assetRepo.findOne({ where: { asset_id: id } });
    if (asset) {
      const cert = await this.certRepo.findOne({ where: { id } });

      let issuerEmail = "";
      if ((asset as any).request_id) {
        const req = await this.requestRepo.findOne({
          where: { request_id: (asset as any).request_id }
        });
        issuerEmail = req?.issuer_email || "";
      }

      return {
        asset_id: asset.asset_id,
        metadata: {
          ...(cert?.metadata || {}),
          title: cert?.metadata?.title || asset.title,
          recipient: cert?.metadata?.recipient || asset.recipient_email,
          issuer: cert?.metadata?.issuer || cert?.metadata?.issuerName || issuerEmail,
          date: cert?.metadata?.date || asset.created_at.toISOString().split('T')[0],
        },
      };
    }

    // Path 2 — look in certificates table by id
    const cert = await this.certRepo.findOne({ where: { id } });
    if (cert) {
      return {
        asset_id: cert.id,
        metadata: cert.metadata || {},
      };
    }

    // Path 3 — look in certificates table by asset_id field using query builder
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

    // Nothing found — return null so controller can handle it
    this.logger.warn(`[getCertificate] No record found for id: ${id}`);
    return null;
  }

  // FIX #1: Extracted duplicated helper into a single private class method
  private findIssuerInDetails(details: any[]): string | null {
    if (!Array.isArray(details)) return null;
    const issuerEntry = details.find(
      (d: any) =>
        d &&
        typeof d === "object" &&
        typeof d.label === "string" &&
        /issuer|issued.by|organization|institution/i.test(d.label) &&
        typeof d.value === "string" &&
        d.value.trim().length > 0
    );
    return issuerEntry?.value || null;
  }

  private normalizeTitleForKey(t: string | undefined | null): string {
    if (!t) return "";
    const noExt = t.replace(/\.[a-z0-9]+$/i, "");
    return noExt
      .toLowerCase()
      .replace(/[_\-]+/g, " ")
      .replace(/\b\d{5,}\b/g, "")   // strip long numeric tokens (timestamps, upload IDs)
      .replace(/[^a-z ]+/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  private titlesMatch(a: string | undefined | null, b: string | undefined | null): boolean {
    return (
      this.normalizeTitleForKey(a) === this.normalizeTitleForKey(b) &&
      this.normalizeTitleForKey(a) !== ""
    );
  }

  private deriveIssuer(metadata: any, norm: any, issuerFromRequest?: string | null): string {
    const m = metadata || {};
    return (
      norm?.issuer ||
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
      ""
    );
  }

  private deriveDate(metadata: any, norm: any, fallback?: string): string {
    const m = metadata || {};
    return (
      norm?.date ||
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
      ""
    );
  }

  /**
   * Collect all certificates for a user and produce a unified structure.
   * @param userIdentifier Optional name or email to filter certificates. If omitted, returns all.
   */
  async aggregateUserCertificates(
    userIdentifier?: string
  ): Promise<UnifiedCredential[]> {
    if (userIdentifier) {
      this.logger.log(`Aggregating certificates for: ${userIdentifier}`);
    } else {
      this.logger.log("Aggregating all certificates");
    }

    // 1. Fetch from Certificate table (AI-extracted)
    const allCerts = await this.certRepo.find({
      order: { created_at: "DESC" },
    });

    const filteredCerts = userIdentifier
      ? allCerts.filter((cert) => {
          const m = cert.metadata || {};
          // FIX #1: cast m.recipient (unknown) to string before calling .toLowerCase()
          const recipient = (String(m.recipient ?? "")).toLowerCase();
          const identifier = userIdentifier.toLowerCase();
          return (
            recipient.includes(identifier) || identifier.includes(recipient)
          );
        })
      : allCerts;

    // 2. Fetch from Asset table (actual files)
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

    // Collect request_ids stored on assets (set when asset was created from a request)
    const requestIdsFromAssets = allAssets
      .map((a) => a.request_id)
      .filter((id): id is string => !!id);

    // Collect all recipient emails for fallback lookups
    const recipientEmails = [
      ...new Set(
        allAssets
          .map((a) => a.recipient_email)
          .filter((e): e is string => !!e)
      ),
    ];
    if (userIdentifier) recipientEmails.push(userIdentifier);
    const uniqueEmails = [...new Set(recipientEmails)];

    // Fetch verifications
    let allVerifications: any[] = [];
    if (assetIds.length > 0 || uniqueEmails.length > 0) {
      const vqb = this.verificationRepo.createQueryBuilder("v");
      const vConds: string[] = [];
      if (assetIds.length > 0) vConds.push("v.asset_id IN (:...assetIds)");
      if (uniqueEmails.length > 0) vConds.push("v.requester_email IN (:...uniqueEmails)");
      allVerifications = await vqb
        .where(vConds.join(" OR "), { assetIds, uniqueEmails })
        .getMany();
    }

    // Fetch requests
    let allRequests: any[] = [];
    if (requestIdsFromAssets.length > 0 || assetIds.length > 0 || uniqueEmails.length > 0) {
      const rqb = this.requestRepo.createQueryBuilder("r");
      const rConds: string[] = [];
      if (requestIdsFromAssets.length > 0) rConds.push("r.request_id IN (:...requestIdsFromAssets)");
      if (assetIds.length > 0) rConds.push("r.asset_id IN (:...assetIds)");
      if (uniqueEmails.length > 0) rConds.push("r.requester_email IN (:...uniqueEmails)");
      allRequests = await rqb
        .where(rConds.join(" OR "), { requestIdsFromAssets, assetIds, uniqueEmails })
        .getMany();
    }

    // Build lookup maps for O(1) access
    const verificationByAssetId = new Map(
      allVerifications
        .filter((v) => v.asset_id)
        .map((v) => [v.asset_id, v])
    );
    const verificationsByEmail = new Map<string, any[]>();
    for (const v of allVerifications) {
      if (v.requester_email) {
        const list = verificationsByEmail.get(v.requester_email) || [];
        list.push(v);
        verificationsByEmail.set(v.requester_email, list);
      }
    }

    const requestByRequestId = new Map(
      allRequests.map((r) => [r.request_id, r])
    );
    const requestByAssetId = new Map(
      allRequests.filter((r) => r.asset_id).map((r) => [r.asset_id, r])
    );
    const requestsByEmail = new Map<string, any[]>();
    for (const r of allRequests) {
      if (!r.requester_email || r.status !== "APPROVED") continue;
      const list = requestsByEmail.get(r.requester_email) || [];
      list.push(r);
      requestsByEmail.set(r.requester_email, list);
    }

    this.logger.log(
      `Found ${filteredCerts.length} metadata records and ${allAssets.length} assets`
    );

    const unifiedCerts: UnifiedCredential[] = [];

    // ── Process Assets (highest fidelity) ──────────────────────────────────

    const assetDiscoveries = await Promise.all(
      allAssets.map((asset) => {
        const matchingCert = filteredCerts.find((c) =>
          // FIX #2: cast c.metadata?.title (unknown) to string | undefined
          this.titlesMatch(c.metadata?.title as string | undefined, asset.title)
        );
        const metadata = matchingCert?.metadata ?? {
          title: asset.title,
          recipient: asset.recipient_email || "User",
          issuer: "",
          date: asset.created_at.toISOString().split("T")[0],
        };
        return this.validationDiscovery
          .discoverValidations(metadata)
          .then((discovery) => ({ asset, metadata, discovery, matchingCert }));
      })
    );

    const consumedCertIds = new Set<string>();

    for (const { asset, metadata, discovery, matchingCert } of assetDiscoveries) {
      if (matchingCert) {
        consumedCertIds.add(matchingCert.id);
      }

      const verification =
        verificationByAssetId.get(asset.asset_id) ??
        (asset.recipient_email
          ? (verificationsByEmail.get(asset.recipient_email) || []).find(
              (v) => !v.asset_id || v.asset_id === asset.asset_id
            )
          : undefined);
      const isVerified = verification?.status === "VERIFIED";

      let relatedRequest: any =
        (asset.request_id ? requestByRequestId.get(asset.request_id) : null) ??
        requestByAssetId.get(asset.asset_id) ??
        null;

      if (!relatedRequest && asset.recipient_email) {
        const emailRequests = requestsByEmail.get(asset.recipient_email) || [];
        if (emailRequests.length === 1) {
          relatedRequest = emailRequests[0];
        } else if (emailRequests.length > 1) {
          const assetTitle = this.normalizeTitleForKey(asset.title);
          relatedRequest =
            emailRequests.find((r) => {
              const desc = (r.description || "").toLowerCase();
              return assetTitle.split(" ").some((word) => word.length > 3 && desc.includes(word));
            }) ?? emailRequests[0];
        }
      }

      const issuerFromRequest: string | null =
        (relatedRequest as any)?.issuer_email ?? null;
      const relatedRequestStatus: string | null =
        (relatedRequest as any)?.status ?? null;

      const norm = discovery.normalized || {};
      const derivedIssuer = this.deriveIssuer(metadata, norm, issuerFromRequest);
      const issuerPresent =
        typeof derivedIssuer === "string" && derivedIssuer.trim().length > 0;
      const derivedDate = this.deriveDate(
        metadata,
        norm,
        asset.created_at.toISOString().split("T")[0]
      );

      const isEmployment =
        (discovery.certificate_type || "").toLowerCase() === "employment";

      const companyVerified = issuerPresent;
      const institutionVerified = issuerPresent;

      const verificationApproved = verification?.status === "VERIFIED";
      const requestCompleted = relatedRequestStatus === "APPROVED";

      this.logger.debug(
        `[EmployerCheck] asset=${asset.asset_id} title="${asset.title}" ` +
        `type=${discovery.certificate_type} ` +
        `verificationStatus=${verification?.status ?? "NOT FOUND"} ` +
        `verificationAssetId=${verification?.asset_id ?? "none"} ` +
        `requestStatus=${relatedRequestStatus ?? "NOT FOUND"} ` +
        `requestId=${relatedRequest?.request_id ?? "none"} ` +
        `verificationApproved=${verificationApproved} requestCompleted=${requestCompleted}`
      );

      const employerVerified = isEmployment
        ? !!(verificationApproved || requestCompleted)
        : false;

      const hasRecipient = !!(norm.recipient || asset.recipient_email);

      let shareLink: string | null = null;
      try {
        shareLink = await this.assetService.getOrCreateShareLink(asset.asset_id);
      } catch {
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
        asset_owner_id: asset.owner_id ?? null,
        asset_recipient_email: asset.recipient_email ?? null,
        asset_request_id: asset.request_id ?? null,
        metadata_source: matchingCert ? "certificate" : "asset",
        institution_verified: institutionVerified,
        company_verified: companyVerified,
        employer_verified: employerVerified,
      });
    }

    // ── Process remaining metadata-only records ─────────────────────────────

    const remainingCerts = filteredCerts.filter(
      (c) => !consumedCertIds.has(c.id)
    );

    const certDiscoveries = await Promise.all(
      remainingCerts.map((cert) =>
        this.validationDiscovery
          .discoverValidations(cert.metadata || {})
          .then((discovery) => ({ cert, discovery }))
      )
    );

    for (const { cert, discovery } of certDiscoveries) {
      const m = cert.metadata || {};
      const norm = discovery.normalized || {};

      const derivedIssuer = this.deriveIssuer(m, norm);
      const issuerPresent =
        typeof derivedIssuer === "string" && derivedIssuer.trim().length > 0;
      const derivedDate = this.deriveDate(m, norm);

      const isEmployment =
        (discovery.certificate_type || m.type || "")
          .toString()
          .toLowerCase() === "employment";

      const companyVerified = issuerPresent;
      const employerVerified = false;
      const hasRecipient = !!(norm.recipient || m.recipient);

      unifiedCerts.push({
        id: cert.id,
        type: discovery.certificate_type || m.type as string || "unknown",
        title: norm.title || m.title as string || m.name as string || "Untitled Certificate",
        issuer: derivedIssuer,
        recipient: norm.recipient || m.recipient as string || "Unknown Recipient",
        date: derivedDate,
        description: norm.description || m.description as string || "",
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

    // ── Deduplicate ─────────────────────────────────────────────────────────

    const pickScore = (c: UnifiedCredential): number => {
      let score = 0;
      if (c.share_link) score += 4;
      if (c.metadata_source === "asset") score += 2;
      if (c.is_verified) score += 1;
      return score;
    };

    const byKey = new Map<string, UnifiedCredential>();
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
    return deduped.sort(
      (a, b) => b.created_at.getTime() - a.created_at.getTime()
    );
  }
}