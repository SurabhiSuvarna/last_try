// import { Injectable } from "@nestjs/common";
// import Groq from "groq-sdk";

// @Injectable()
// export class ValidationDiscoveryService {

//   async discoverValidations(metadata: any) {

//     const groq = new Groq({
//       apiKey: process.env.GROQ_API_KEY
//     });

//     const prompt = `
// You are a credential verification expert.

// Analyze the certificate metadata and determine:

// 1. certificate_type
// 2. required_validations

// Possible certificate types:
// education
// skill
// employment
// competition
// compliance

// Certificate metadata:
// ${JSON.stringify(metadata)}

// Return ONLY JSON:

// {
//  "certificate_type": "",
//  "required_validations": []
// }
// `;

//     const completion = await groq.chat.completions.create({
//       model: "llama-3.1-8b-instant",
//       temperature: 0,
//       messages: [
//         {
//           role: "user",
//           content: prompt
//         }
//       ]
//     });

//     const output =
//       completion.choices?.[0]?.message?.content || "{}";

//     try {
//       const cleaned = output
//         .replace(/```json/g, "")
//         .replace(/```/g, "")
//         .trim();

//       const jsonMatch = cleaned.match(/\{[\s\S]*\}/);

//       if (!jsonMatch) return {};

//       const parsed = JSON.parse(jsonMatch[0]);

// const validationRules = {
//   skill: [
//     "issuer_verification",
//     "identity_check"
//   ],

//   education: [
//     "institution_verification",
//     "identity_check"
//   ],

//   employment: [
//     "employer_confirmation",
//     "identity_check"
//   ],

//   competition: [
//     "issuer_verification"
//   ],

//   compliance: [
//     "authority_verification",
//     "expiry_check"
//   ]
// };

// const type = parsed.certificate_type as keyof typeof validationRules;

// return {
//   certificate_type: type,
//   required_validations:
//     validationRules[type] || []
// };

//     } catch {
//       return {};
//     }

//   }

// }














// import { Injectable, Logger } from "@nestjs/common";
// import Groq from "groq-sdk";
// import * as crypto from "crypto";

// @Injectable()
// export class ValidationDiscoveryService {
//   private readonly logger = new Logger(ValidationDiscoveryService.name);
//   private readonly cache = new Map<string, { at: number; value: any }>();
//   private readonly cacheTtlMs = 5 * 60 * 1000; // 5 minutes

//   private stableKey(metadata: any) {
//     // Keep key small + stable for caching
//     const raw = JSON.stringify(metadata ?? {});
//     return crypto.createHash("sha256").update(raw).digest("hex");
//   }

//   private fallback(metadata: any) {
//     const m = metadata || {};
//     const title = m.title || m.name || "";
//     const issuer =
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
//       "";
//     const recipient = m.recipient || m.recipientId || m.recipient_email || "";
//     const date = m.date || m.issued_at || m.issued_on || m.issue_date || "";
//     const description = m.description || "";

//     const blob = `${title} ${m.category || ""} ${description}`.toLowerCase();
//     const certificate_type =
//       /degree|university|college|school|transcript|diploma/.test(blob)
//         ? "education"
//         : /employment|experience|salary|hr|company/.test(blob)
//         ? "employment"
//         : /license|permit|compliance|authority|expires/.test(blob)
//         ? "compliance"
//         : /award|competition|winner|rank|contest/.test(blob)
//         ? "competition"
//         : /course|bootcamp|certification|skill/.test(blob)
//         ? "skill"
//         : "unknown";

//     const validationRules: Record<string, string[]> = {
//       education: ["Institution Verification", "Identity Verification"],
//       employment: ["Employer Verification", "Employment Period Validation", "Identity Verification", "HR Confirmation", "Issuer Existence"],
//       skill: ["Platform Verification", "Identity Match", "Issuer Existence"],
//       compliance: ["Authority Verification", "Expiration Check", "Identity Verification", "Issuer Existence"],
//       competition: ["Organizer Verification", "Identity Verification", "Issuer Existence"],
//       unknown: [],
//     };

//     return {
//       certificate_type,
//       required_validations: validationRules[certificate_type] || [],
//       normalized: { title, issuer, recipient, date, description },
//     };
//   }

//   async discoverValidations(metadata: any) {
//     const key = this.stableKey(metadata);
//     const now = Date.now();
//     const cached = this.cache.get(key);
//     if (cached && now - cached.at < this.cacheTtlMs) {
//       return cached.value;
//     }

//     // Speed-first mode: avoid Groq unless explicitly enabled.
//     // - GROQ_MODE=off    => never call Groq (fastest)
//     // - GROQ_MODE=auto   => call Groq only when metadata is missing key fields
//     // - GROQ_MODE=always => always call Groq (slowest / most accurate)
//     const groqMode = (process.env.GROQ_MODE || "auto").toLowerCase();
//     if (groqMode === "off") {
//       const fb = this.fallback(metadata);
//       this.cache.set(key, { at: now, value: fb });
//       return fb;
//     }

//     this.logger.log('--- Starting Validation Discovery ---');
//     this.logger.debug('Received Metadata:', JSON.stringify(metadata));

//     if (groqMode === "auto") {
//       // If metadata already contains the essentials, skip Groq to keep aggregation fast.
//       const m = metadata || {};
//       const hasTitle = !!(m.title || m.name);
//       const hasRecipient = !!(m.recipient || m.recipientId || m.recipient_email);
//       const hasIssuer = !!(
//         m.issuer ||
//         m.issuerName ||
//         m.issuer_name ||
//         m.organization ||
//         m.organisation ||
//         m.institution ||
//         m.institute ||
//         m.issuing_authority ||
//         m.issuingAuthority ||
//         m.issued_by ||
//         m.issuedBy
//       );
//       const hasDescription = !!m.description;

//       if (hasTitle && hasRecipient && (hasIssuer || hasDescription)) {
//         const fb = this.fallback(metadata);
//         this.cache.set(key, { at: now, value: fb });
//         return fb;
//       }
//     }

//     if (!process.env.GROQ_API_KEY) {
//       this.logger.error('GROQ_API_KEY is not set. Cannot perform AI discovery.');
//       const fb = this.fallback(metadata);
//       this.cache.set(key, { at: now, value: fb });
//       return fb;
//     }

//     const groq = new Groq({
//       apiKey: process.env.GROQ_API_KEY
//     });

//     const prompt = `
// You are a credential verification expert.

// Analyze the certificate metadata and determine:

// 1. certificate_type: Must be one of: [education, skill, employment, compliance, competition]
// 2. normalized_fields (title, issuer, recipient, date, description)

// Guidelines for certificate_type:
// - education: University degrees, school diplomas, transcripts.
// - employment: Experience letters, salary slips, work certificates.
// - skill: Online courses, technical certifications, bootcamps.
// - compliance: Licenses, permits, professional certifications (e.g., CPA, PE).
// - competition: Awards, contest certificates, sports achievements.

// Certificate metadata:
// ${JSON.stringify(metadata)}

// Return ONLY JSON:

// {
//  "certificate_type": "",
//  "normalized_fields": {
//    "title": "",
//    "issuer": "",
//    "recipient": "",
//    "date": "",
//    "description": ""
//  }
// }
// `;

//     let completion: any;
//     try {
//       completion = await groq.chat.completions.create({
//         model: "llama-3.1-8b-instant",
//         temperature: 0,
//         messages: [{ role: "user", content: prompt }],
//       });
//     } catch (e: any) {
//       // If Groq rate-limits, fall back to deterministic extraction so the API never fails.
//       const msg = e?.message || "";
//       const isRateLimited = String(msg).includes("rate_limit_exceeded") || e?.status === 429;
//       if (isRateLimited) {
//         this.logger.warn(`[ValidationDiscovery] Groq rate-limited; using fallback extraction for now.`);
//         const fb = this.fallback(metadata);
//         this.cache.set(key, { at: now, value: fb });
//         return fb;
//       }
//       throw e;
//     }

//     const output =
//       completion.choices?.[0]?.message?.content || "{}";

//     this.logger.debug('Raw AI Response:', output);

//     try {
//       const cleaned = output
//         .replace(/```json/g, "")
//         .replace(/```/g, "")
//         .trim();

//       const jsonMatch = cleaned.match(/\{[\s\S]*\}/);

//       if (!jsonMatch) {
//         this.logger.warn('No valid JSON object found in AI response.');
//         const fb = this.fallback(metadata);
//         this.cache.set(key, { at: now, value: fb });
//         return fb;
//       }

//       const parsed = JSON.parse(jsonMatch[0]);
//       this.logger.debug('Parsed AI JSON:', JSON.stringify(parsed));

// const validationRules: Record<string, string[]> = {
//   education: [
//     "Institution Verification",
//     "Identity Verification",
//   ],
//   employment: [
//     "Employer Verification",
//     "Employment Period Validation",
//     "Identity Verification",
//     "HR Confirmation",
//     "Issuer Existence"
//   ],
//   skill: [
//     "Platform Verification",
//     "Identity Match",
//     "Issuer Existence"
//   ],
//   compliance: [
//     "Authority Verification",
//     "Expiration Check",
//     "Identity Verification",
//     "Issuer Existence"
//   ],
//   competition: [
//     "Organizer Verification",
//     "Identity Verification",
//     "Issuer Existence"
//   ]
// };

// const type = (parsed.certificate_type || "").toLowerCase();
// const rules = validationRules[type] || [
//   "Issuer Existence",
//   "Identity Verification"
// ];

// return {
//   certificate_type: type || "unknown",
//   required_validations: rules,
//   normalized: parsed.normalized_fields || {}
// };

//     } catch {
//       const fb = this.fallback(metadata);
//       this.cache.set(key, { at: now, value: fb });
//       return fb;
//     }

//   }

// }






import { Injectable, Logger } from "@nestjs/common";
import Groq from "groq-sdk";
import * as crypto from "crypto";

@Injectable()
export class ValidationDiscoveryService {
  private readonly logger = new Logger(ValidationDiscoveryService.name);
  private readonly cache = new Map<string, { at: number; value: any }>();
  private readonly cacheTtlMs = 5 * 60 * 1000; // 5 minutes

  // FIX #5 & #6: Single source of truth for validation rules (was duplicated + inconsistent)
  private readonly VALIDATION_RULES: Record<string, string[]> = {
    education: ["Institution Verification", "Identity Verification"],
    employment: [
      "Company Verification",
      "Employer Verification",
      "Identity Verification",
    ],
    skill: ["Institution Verification", "Identity Verification"],
    compliance: [
      "Authority Verification",
      "Expiration Check",
      "Identity Verification",
      "Issuer Existence",
    ],
    competition: [
      "Organizer Verification",
      "Identity Verification",
    ],
    unknown: ["Issuer Existence", "Identity Verification"],
  };

  private stableKey(metadata: any): string {
    const raw = JSON.stringify(metadata ?? {});
    return crypto.createHash("sha256").update(raw).digest("hex");
  }

  private classifyCertificateType(text: string, issuer: string): string {
    // FIX #3: Scoring-based classification to avoid first-match shadowing.
    // Each type accumulates points; highest score wins.
    const patterns: Record<string, RegExp[]> = {
      education: [
        /degree/,
        /university/,
        /college/,
        /school/,
        /transcript/,
        /diploma/,
        /btech/,
        /\bbe\b/,
        /msc/,
        /bsc/,
      ],
      employment: [
       /internship/,
  /intern\b/,
  /completion/,     // ← add this — "internship completion"
  /employment/,
  /experience/,
  /developer/,
  /engineer/,
  /company/,
  /employee/,
  /designation/,
  /role/,
  /position/,
  /full stack/,
  /employer/,
      ],
      skill: [
        /course/,
        /bootcamp/,
        /certification/,
        /skill/,
        /assessment/,
        /training/,
        /problem solving/,
      ],
      compliance: [
        /licen[sc]e/,     // ← matches both "license" and "licence"
  /permit/,
  /compliance/,
  /authority/,
  /regulatory/,
  /government/,
  /certified/,
  /driving/,
      ],
      competition: [
        /award/,
        /competition/,
        /winner/,
        /rank/,
        /contest/,
        /hackathon/,
      ],
    };

    const scores: Record<string, number> = {
      education: 0,
      employment: 0,
      skill: 0,
      compliance: 0,
      competition: 0,
    };

    for (const [type, regexes] of Object.entries(patterns)) {
      for (const regex of regexes) {
        if (regex.test(text)) {
          scores[type]++;
        }
      }
    }

    const best = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];

    // If the top score is 0 and issuer exists, default to "skill"
    if (best[1] === 0) {
      return issuer ? "skill" : "unknown";
    }

    return best[0];
  }

  private fallback(metadata: any) {
    const m = metadata || {};
    const title = m.title || m.name || "";
    const issuer =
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
      "";
    const recipient = m.recipient || m.recipientId || m.recipient_email || "";
    const date = m.date || m.issued_at || m.issued_on || m.issue_date || "";
    const description = m.description || "";

    const detailsText = Array.isArray(m.certificateDetails)
      ? m.certificateDetails
          .map((d: any) => `${d?.label || ""} ${d?.value || ""}`)
          .join(" ")
      : Array.isArray(m.details)
      ? m.details
          .map((d: any) => `${d?.label || ""} ${d?.value || ""}`)
          .join(" ")
      : "";

    // FIX #4: Include m.category in the text used for classification (was in unused `blob`)
    const text =
      `${title} ${m.category || ""} ${description} ${detailsText}`.toLowerCase();

    // FIX #3: Use scoring classifier instead of if/else chain
    const certificate_type = this.classifyCertificateType(text, issuer);

    return {
      certificate_type,
      required_validations: this.VALIDATION_RULES[certificate_type] || this.VALIDATION_RULES["unknown"],
      normalized: { title, issuer, recipient, date, description },
    };
  }

  async discoverValidations(metadata: any) {
    const key = this.stableKey(metadata);
    const now = Date.now();
    const cached = this.cache.get(key);
    if (cached && now - cached.at < this.cacheTtlMs) {
      return cached.value;
    }

    // Speed-first mode: avoid Groq unless explicitly enabled.
    // - GROQ_MODE=off    => never call Groq (fastest)
    // - GROQ_MODE=auto   => call Groq only when metadata is missing key fields
    // - GROQ_MODE=always => always call Groq (slowest / most accurate)
    const groqMode = (process.env.GROQ_MODE || "auto").toLowerCase();

    if (groqMode === "off") {
      const fb = this.fallback(metadata);
      this.cache.set(key, { at: now, value: fb });
      return fb;
    }

    this.logger.log("--- Starting Validation Discovery ---");
    this.logger.debug("Received Metadata:", JSON.stringify(metadata));

    if (groqMode === "auto") {
      const m = metadata || {};
      const hasTitle = !!(m.title || m.name);
      const hasRecipient = !!(
        m.recipient ||
        m.recipientId ||
        m.recipient_email
      );
      const hasIssuer = !!(
        m.issuer ||
        m.issuerName ||
        m.issuer_name ||
        m.organization ||
        m.organisation ||
        m.institution ||
        m.institute ||
        m.issuing_authority ||
        m.issuingAuthority ||
        m.issued_by ||
        m.issuedBy
      );

      // FIX #7: Don't require description — it's often absent on real certificates.
      // Gate on title + issuer + recipient only.
      if (hasTitle && hasRecipient && hasIssuer) {
        const fb = this.fallback(metadata);
        this.cache.set(key, { at: now, value: fb });
        return fb;
      }
    }

    if (!process.env.GROQ_API_KEY) {
      this.logger.error(
        "GROQ_API_KEY is not set. Cannot perform AI discovery."
      );
      const fb = this.fallback(metadata);
      this.cache.set(key, { at: now, value: fb });
      return fb;
    }

    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

    const prompt = `
You are a credential verification expert.

Analyze the certificate metadata and determine:

1. certificate_type: Must be one of: [education, skill, employment, compliance, competition]
2. normalized_fields (title, issuer, recipient, date, description)

Guidelines for certificate_type:
- education: University degrees, school diplomas, transcripts.
- employment: Experience letters, salary slips, work certificates.
- skill: Online courses, technical certifications, bootcamps.
- compliance: Licenses, permits, professional certifications (e.g., CPA, PE).
- competition: Awards, contest certificates, sports achievements.

Certificate metadata:
${JSON.stringify(metadata)}

Return ONLY JSON:

{
  "certificate_type": "",
  "normalized_fields": {
    "title": "",
    "issuer": "",
    "recipient": "",
    "date": "",
    "description": ""
  }
}
`;

    let completion: any;
    try {
      completion = await groq.chat.completions.create({
        model: "llama-3.1-8b-instant",
        temperature: 0,
        messages: [{ role: "user", content: prompt }],
      });
    } catch (e: any) {
      const msg = e?.message || "";
      const isRateLimited =
        String(msg).includes("rate_limit_exceeded") || e?.status === 429;
      if (isRateLimited) {
        this.logger.warn(
          "[ValidationDiscovery] Groq rate-limited; using fallback extraction."
        );
        const fb = this.fallback(metadata);
        this.cache.set(key, { at: now, value: fb });
        return fb;
      }
      throw e;
    }

    const output = completion.choices?.[0]?.message?.content || "{}";
    this.logger.debug("Raw AI Response:", output);

    try {
      const cleaned = output
        .replace(/```json/g, "")
        .replace(/```/g, "")
        .trim();

      const jsonMatch = cleaned.match(/\{[\s\S]*\}/);

      if (!jsonMatch) {
        this.logger.warn("No valid JSON object found in AI response.");
        const fb = this.fallback(metadata);
        this.cache.set(key, { at: now, value: fb });
        return fb;
      }

      const parsed = JSON.parse(jsonMatch[0]);
      this.logger.debug("Parsed AI JSON:", JSON.stringify(parsed));

      // If Groq returns unknown or empty type, fall back to deterministic classifier
      const fb = this.fallback(metadata);
      let type = (parsed.certificate_type || "").toLowerCase();
      if (!type || type === "unknown") {
        type = fb.certificate_type;
      }

      // FIX #5 & #6: Use the single shared VALIDATION_RULES constant
      const rules =
        this.VALIDATION_RULES[type] || this.VALIDATION_RULES["unknown"];

      // Merge AI-normalized fields with deterministic normalization so
      // issuer/title/etc are never lost when Groq omits them.
      const normalized = {
        ...(fb.normalized || {}),
        ...(parsed.normalized_fields || {}),
      };

      // FIX #1: Cache the successful Groq result (was missing before)
      const result = {
        certificate_type: type,
        required_validations: rules,
        normalized,
      };
      this.cache.set(key, { at: now, value: result });
      return result;

    } catch (parseError) {
      // FIX #8: Log parse errors instead of silently swallowing them
      this.logger.warn(
        "[ValidationDiscovery] Failed to parse Groq JSON response:",
        parseError
      );
      const fb = this.fallback(metadata);
      this.cache.set(key, { at: now, value: fb });
      return fb;
    }
  }
}