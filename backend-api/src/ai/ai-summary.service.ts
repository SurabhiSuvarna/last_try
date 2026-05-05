// import { Injectable } from "@nestjs/common";
// import { InjectRepository } from "@nestjs/typeorm";
// import { Repository } from "typeorm";
// import Groq from "groq-sdk";

// import { AiSummary } from "./ai-summary.entity";
// import { Certificate } from "../certificates/certificate.entity";
// import { User } from "../users/user.entity";

// @Injectable()
// export class AiSummaryService {
//   constructor(
//     @InjectRepository(AiSummary)
//     private readonly repo: Repository<AiSummary>,

//     @InjectRepository(Certificate)
//     private readonly certRepo: Repository<Certificate>,

//     @InjectRepository(User)
//     private readonly userRepo: Repository<User>
//   ) {}

//   /*
//   ===============================
//   GET EXISTING SUMMARY
//   ===============================
//   */

//   async getByEmailOrWallet(email?: string, wallet?: string) {
//     if (email) {
//       const found = await this.repo.findOne({ where: { email } });
//       if (found) return found;
//     }
//     if (wallet) {
//       const found = await this.repo.findOne({
//         where: { wallet_address: wallet },
//       });
//       if (found) return found;
//     }
//     return null;
//   }

//   /*
//   ===============================
//   SAVE SUMMARY
//   ===============================
//   */

//   async saveSummary(params: {
//     email?: string;
//     wallet_address?: string;
//     summary: string;
//     certificate_count?: number;
//   }) {
//     const existing = await this.getByEmailOrWallet(
//       params.email,
//       params.wallet_address
//     );

//     if (existing) {
//       existing.summary = params.summary;
//       if (params.certificate_count !== undefined) {
//         existing.certificate_count = params.certificate_count;
//       }
//       return this.repo.save(existing);
//     }

//     const created = this.repo.create({
//       email: params.email ?? null,
//       wallet_address: params.wallet_address ?? null,
//       summary: params.summary,
//       certificate_count: params.certificate_count ?? 0,
//     });

//     return this.repo.save(created);
//   }

//   /*
//   ===============================
//   CERTIFICATE LOOKUP
//   ===============================
//   */

//   async getCertificates(email?: string, wallet?: string) {
//     const allCertificates = await this.certRepo.find({
//       order: { created_at: "DESC" },
//     });

//     if (!allCertificates.length) return [];

//     const matches = allCertificates.filter((cert) => {
//       const metadata = (cert.metadata ?? {}) as Record<string, any>;

//       const metadataEmail =
//         metadata.recipient_email ||
//         metadata.recipientEmail ||
//         metadata.email ||
//         metadata.user_email ||
//         "";

//       const metadataWallet =
//         metadata.holderWallet ||
//         metadata.issuerWallet ||
//         metadata.wallet ||
//         metadata.ownerWallet ||
//         metadata.recipient_wallet ||
//         "";

//       const emailMatch =
//         email &&
//         metadataEmail &&
//         metadataEmail.toLowerCase() === email.toLowerCase();

//       const walletMatch =
//         wallet &&
//         metadataWallet &&
//         metadataWallet.toLowerCase() === wallet.toLowerCase();

//       return emailMatch || walletMatch;
//     });

//     if (!matches.length) {
//       return allCertificates.filter(
//         (c) => c.metadata && Object.keys(c.metadata).length > 0
//       );
//     }

//     return matches;
//   }

//   /*
//   ===============================
//   ORGANIZATION INSIGHTS
//   — returns all ai_summaries rows with full_name from users table
//   — response shape matches frontend UserInsight interface
//   ===============================
//   */

//   async getOrganizationInsights() {
//     const summaries = await this.repo.find({
//       order: { updated_at: "DESC" },
//     });

//     // Enrich each summary with full_name from users table
//     const results = await Promise.all(
//       summaries.map(async (s) => {
//         let full_name: string | null = null;

//         if (s.email) {
//           const user = await this.userRepo.findOne({
//             where: { email: s.email },
//           });
//           full_name = user?.full_name ?? null;
//         }

//         if (!full_name && s.wallet_address) {
//           const user = await this.userRepo.findOne({
//             where: { wallet_address: s.wallet_address },
//           });
//           full_name = user?.full_name ?? null;
//         }

//         return {
//           email: s.email ?? s.wallet_address ?? "Unknown",
//           full_name,
//           summary: s.summary ?? null,
//           status: s.summary ? "available" : "not_generated",
//           certificate_count: s.certificate_count,
//           updated_at: s.updated_at,
//         };
//       })
//     );

//     return results;
//   }

//   /*
//   ===============================
//   METADATA EXTRACTION
//   ===============================
//   */

//   async extractCertificateMetadata(text: string) {
//     if (!process.env.GROQ_API_KEY) {
//       throw new Error("GROQ_API_KEY missing");
//     }

//     const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

//     const prompt = `
// Extract structured certificate metadata.

// Return ONLY valid JSON.

// Fields:
// title
// recipient
// recipient_email
// issuer
// date
// description

// Certificate text:
// ${text}
// `;

//     const completion = await groq.chat.completions.create({
//       model: "llama-3.1-8b-instant",
//       temperature: 0,
//       messages: [{ role: "user", content: prompt }],
//     });

//     const output = completion.choices?.[0]?.message?.content ?? "";

//     try {
//       const cleaned = output
//         .replace(/```json/g, "")
//         .replace(/```/g, "")
//         .trim();

//       const match = cleaned.match(/\{[\s\S]*?\}/);
//       if (!match) return {};

//       return JSON.parse(match[0]);
//     } catch {
//       return {};
//     }
//   }

//   /*
//   ===============================
//   AI SUMMARY GENERATOR
//   ===============================
//   */

//   async generateSummaryFromCertificates(email?: string, wallet?: string) {
//     const certificates = await this.getCertificates(email, wallet);

//     if (!certificates.length) {
//       return "No certificates found to generate profile.";
//     }

//     const existing = await this.getByEmailOrWallet(email, wallet);
//     if (existing && existing.certificate_count === certificates.length) {
//       console.log("Using cached AI summary");
//       return existing.summary;
//     }

//     console.log("Regenerating AI summary with latest certificates");

//     const seen = new Set<string>();

//     const normalized = certificates
//       .map((c) => {
//         const m = (c.metadata ?? {}) as Record<string, any>;
//         return {
//           title: m.title ?? "",
//           description: m.description ?? "",
//           recipient:
//             m.recipient ?? m.recipient_fullname ?? m.recipientName ?? "",
//           issuer: m.issuer ?? m.issuerName ?? m.organization ?? "",
//         };
//       })
//       .filter((c) => {
//         if (!c.title) return false;
//         const key = `${c.title}-${c.issuer}`;
//         if (seen.has(key)) return false;
//         seen.add(key);
//         return true;
//       });

//     console.log("=== CERTIFICATE DATA SENT TO AI ===");
//     console.log(JSON.stringify(normalized, null, 2));

//     let fullName = "";
//     if (email) {
//       const user = await this.userRepo.findOne({ where: { email } });
//       fullName = user?.full_name ?? email.split("@")[0];
//     }
//     if (!fullName && wallet) {
//       const user = await this.userRepo.findOne({
//         where: { wallet_address: wallet },
//       });
//       fullName = user?.full_name ?? "";
//     }
//     if (!fullName) fullName = normalized[0]?.recipient || "Candidate";

//     if (!process.env.GROQ_API_KEY) return "GROQ_API_KEY missing";

//     const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

//     const prompt = `
// You are a professional resume writer.

// Using ONLY the certificate data below, generate a structured resume-style profile.

// Return output EXACTLY in this format:

// Full Name: ${fullName}

// Professional Summary:
// (2–3 strong sentences describing strengths based ONLY on certificates)

// Key Skills:
// - Skill 1
// - Skill 2
// - Skill 3
// - Skill 4
// (Maximum 6 skills. Extract only from certificate titles or descriptions.)

// Certifications & Achievements:
// - Certificate Title – Issuer (short impact statement)
// - Certificate Title – Issuer (short impact statement)

// Rules:
// Do NOT invent experience
// Do NOT add skills not present in certificates
// Keep concise and professional
// No markdown symbols like ** or ###

// Certificate Data:
// ${JSON.stringify(normalized, null, 2)}
// `;

//     const completion = await groq.chat.completions.create({
//       model: "llama-3.1-8b-instant",
//       messages: [{ role: "user", content: prompt }],
//       temperature: 0.4,
//     });

//     const summary =
//       completion.choices?.[0]?.message?.content?.trim() ??
//       "Unable to generate summary.";

//     await this.saveSummary({
//       email,
//       wallet_address: wallet,
//       summary,
//       certificate_count: certificates.length,
//     });

//     return summary;
//   }
// }










import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import Groq from "groq-sdk";

import { AiSummary } from "./ai-summary.entity";
import { Certificate } from "../certificates/certificate.entity";
import { User } from "../users/user.entity";

@Injectable()
export class AiSummaryService {
  constructor(
    @InjectRepository(AiSummary)
    private readonly repo: Repository<AiSummary>,

    @InjectRepository(Certificate)
    private readonly certRepo: Repository<Certificate>,

    @InjectRepository(User)
    private readonly userRepo: Repository<User>
  ) {}

  /*
  ===============================
  GET EXISTING SUMMARY
  ===============================
  */

  async getByEmailOrWallet(email?: string, wallet?: string) {
    if (email) {
      const found = await this.repo.findOne({ where: { email } });
      if (found) return found;
    }
    if (wallet) {
      const found = await this.repo.findOne({
        where: { wallet_address: wallet },
      });
      if (found) return found;
    }
    return null;
  }

  /*
  ===============================
  SAVE SUMMARY
  ===============================
  */

  async saveSummary(params: {
    email?: string;
    wallet_address?: string;
    summary: string;
    certificate_count?: number;
  }) {
    const existing = await this.getByEmailOrWallet(
      params.email,
      params.wallet_address
    );

    if (existing) {
      existing.summary = params.summary;
      if (params.certificate_count !== undefined) {
        existing.certificate_count = params.certificate_count;
      }
      return this.repo.save(existing);
    }

    const created = this.repo.create({
      email: params.email ?? null,
      wallet_address: params.wallet_address ?? null,
      summary: params.summary,
      certificate_count: params.certificate_count ?? 0,
    });

    return this.repo.save(created);
  }

  /*
  ===============================
  CERTIFICATE LOOKUP
  ===============================
  */

  async getCertificates(email?: string, wallet?: string) {
    const allCertificates = await this.certRepo.find({
      order: { created_at: "DESC" },
    });

    if (!allCertificates.length) return [];

    const matches = allCertificates.filter((cert) => {
      const metadata = (cert.metadata ?? {}) as Record<string, any>;

      const metadataEmail =
        metadata.recipient_email ||
        metadata.recipientEmail ||
        metadata.email ||
        metadata.user_email ||
        "";

      const metadataWallet =
        metadata.holderWallet ||
        metadata.issuerWallet ||
        metadata.wallet ||
        metadata.ownerWallet ||
        metadata.recipient_wallet ||
        "";

      const emailMatch =
        email &&
        metadataEmail &&
        metadataEmail.toLowerCase() === email.toLowerCase();

      const walletMatch =
        wallet &&
        metadataWallet &&
        metadataWallet.toLowerCase() === wallet.toLowerCase();

      return emailMatch || walletMatch;
    });

    if (!matches.length) {
      return allCertificates.filter(
        (c) => c.metadata && Object.keys(c.metadata).length > 0
      );
    }

    return matches;
  }

  /*
  ===============================
  ORGANIZATION INSIGHTS
  — returns all ai_summaries rows with full_name from users table
  — response shape matches frontend UserInsight interface
  ===============================
  */

  async getOrganizationInsights() {
    const summaries = await this.repo.find({
      order: { updated_at: "DESC" },
    });

    // Enrich each summary with full_name from users table
    const results = await Promise.all(
      summaries.map(async (s) => {
        let full_name: string | null = null;

        if (s.email) {
          const user = await this.userRepo.findOne({
            where: { email: s.email },
          });
          full_name = user?.full_name ?? null;
        }

        if (!full_name && s.wallet_address) {
          const user = await this.userRepo.findOne({
            where: { wallet_address: s.wallet_address },
          });
          full_name = user?.full_name ?? null;
        }

        return {
          email: s.email ?? s.wallet_address ?? "Unknown",
          full_name,
          summary: s.summary ?? null,
          status: s.summary ? "available" : "not_generated",
          certificate_count: s.certificate_count,
          updated_at: s.updated_at,
        };
      })
    );

    return results;
  }

  /*
  ===============================
  METADATA EXTRACTION
  ===============================
  */

  async extractCertificateMetadata(text: string) {
    if (!process.env.GROQ_API_KEY) {
      throw new Error("GROQ_API_KEY missing");
    }

    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

    const prompt = `
Extract structured certificate metadata.

Return ONLY valid JSON.

Fields:
title
recipient
recipient_email
issuer
date
description

Certificate text:
${text}
`;

    const completion = await groq.chat.completions.create({
      model: "llama-3.1-8b-instant",
      temperature: 0,
      messages: [{ role: "user", content: prompt }],
    });

    const output = completion.choices?.[0]?.message?.content ?? "";

    try {
      const cleaned = output
        .replace(/```json/g, "")
        .replace(/```/g, "")
        .trim();

      const match = cleaned.match(/\{[\s\S]*?\}/);
      if (!match) return {};

      return JSON.parse(match[0]);
    } catch {
      return {};
    }
  }

  /*
  ===============================
  AI SUMMARY GENERATOR
  ===============================
  */

  async generateSummaryFromCertificates(email?: string, wallet?: string) {
    const certificates = await this.getCertificates(email, wallet);

    if (!certificates.length) {
      return "No certificates found to generate profile.";
    }

    const existing = await this.getByEmailOrWallet(email, wallet);
    if (existing && existing.certificate_count === certificates.length) {
      console.log("Using cached AI summary");
      return existing.summary;
    }

    console.log("Regenerating AI summary with latest certificates");

    const seen = new Set<string>();

    const normalized = certificates
      .map((c) => {
        const m = (c.metadata ?? {}) as Record<string, any>;
        return {
          title: m.title ?? "",
          description: m.description ?? "",
          recipient:
            m.recipient ?? m.recipient_fullname ?? m.recipientName ?? "",
          issuer: m.issuer ?? m.issuerName ?? m.organization ?? "",
        };
      })
      .filter((c) => {
        if (!c.title) return false;
        const key = `${c.title}-${c.issuer}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

    console.log("=== CERTIFICATE DATA SENT TO AI ===");
    console.log(JSON.stringify(normalized, null, 2));

    let fullName = "";
    if (email) {
      const user = await this.userRepo.findOne({ where: { email } });
      fullName = user?.full_name ?? email.split("@")[0];
    }
    if (!fullName && wallet) {
      const user = await this.userRepo.findOne({
        where: { wallet_address: wallet },
      });
      fullName = user?.full_name ?? "";
    }
    if (!fullName) fullName = normalized[0]?.recipient || "Candidate";

    if (!process.env.GROQ_API_KEY) return "GROQ_API_KEY missing";

    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

    const prompt = `
You are a professional resume writer.

Using ONLY the certificate data below, generate a structured resume-style profile.

Return output EXACTLY in this format:

Full Name: ${fullName}

Professional Summary:
(2–3 strong sentences describing strengths based ONLY on certificates)

Key Skills:
- Skill 1
- Skill 2
- Skill 3
- Skill 4
(Maximum 6 skills. Extract only from certificate titles or descriptions.)

Certifications & Achievements:
- Certificate Title – Issuer (short impact statement)
- Certificate Title – Issuer (short impact statement)

Rules:
Do NOT invent experience
Do NOT add skills not present in certificates
Keep concise and professional
No markdown symbols like ** or ###

Certificate Data:
${JSON.stringify(normalized, null, 2)}
`;

    const completion = await groq.chat.completions.create({
      model: "llama-3.1-8b-instant",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.4,
    });

    const summary =
      completion.choices?.[0]?.message?.content?.trim() ??
      "Unable to generate summary.";

    await this.saveSummary({
      email,
      wallet_address: wallet,
      summary,
      certificate_count: certificates.length,
    });

    return summary;
  }
}