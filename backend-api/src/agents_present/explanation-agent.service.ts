// import { Injectable } from "@nestjs/common";
// import Groq from "groq-sdk";

// @Injectable()
// export class ExplanationAgentService {

//   async explainTrust(validations: any, trustScore: number) {

//     const groq = new Groq({
//       apiKey: process.env.GROQ_API_KEY
//     });

//     const prompt = `
// Explain certificate credibility to a human verifier.

// Trust score: ${trustScore}

// Validation results:
// ${JSON.stringify(validations)}

// Explain why the certificate is trustworthy or risky.
// Return a short explanation.
// `;

//     const completion =
//       await groq.chat.completions.create({
//         model: "llama-3.1-8b-instant",
//         temperature: 0.2,
//         messages: [
//           {
//             role: "user",
//             content: prompt
//           }
//         ]
//       });

//     return completion.choices?.[0]?.message?.content || "";
//   }

// }


// import { Injectable } from "@nestjs/common";

// @Injectable()
// export class ExplanationAgentService {

//   explainTrust(credential: any, presentation: any) {

//     const highlights = presentation.highlights || [];
//     const suppressed = presentation.suppressed || [];

//     if (highlights.length > suppressed.length) {

//       return `This certificate appears trustworthy because ${highlights.join(
//         ", "
//       )} were successfully validated.`;

//     }

//     if (suppressed.length > 0) {

//       return `This certificate may require additional verification because ${suppressed.join(
//         ", "
//       )} could not be confirmed.`;

//     }

//     return "The certificate credibility could not be determined.";
//   }

// }







// import { Injectable } from "@nestjs/common";

// @Injectable()
// export class ExplanationAgentService {
// async explain(metadata: any, presentation: any) {
//   const highlights = presentation.highlights || [];
//   const suppressed = presentation.suppressed || [];

//   let score = 50;
//   if (highlights.includes("Recipient Identity Present")) score += 25;
//   if (highlights.includes("Institution Verified")) score += 25;
//   if (suppressed.includes("Institution Not Verified")) score -= 20;
//   score = Math.max(0, Math.min(100, score));

//   const verdict =
//     score > 80 ? "Highly Trustworthy"
//     : score > 60 ? "Moderately Trustworthy"
//     : "Needs Verification";

//   // Build a meaningful explanation from actual metadata
//   const title = metadata.title || "This certificate";
//   const issuer = metadata.issuer || null;
//   const recipient = metadata.recipient || null;
//   const date = metadata.date || null;
//   const type = metadata.category || metadata.type || null;

//   let explanation = "";

//   if (score > 80) {
//     explanation = `${title} is considered highly trustworthy.`;
//     if (issuer) explanation += ` It was issued by ${issuer},`;
//     if (recipient) explanation += ` awarded to ${recipient}`;
//     if (date) explanation += ` on ${date}`;
//     explanation += ".";
//     if (issuer) explanation += ` The issuing institution has been identified, which confirms the certificate's authenticity.`;
//     if (recipient) explanation += ` The recipient's identity is present and traceable.`;
//   } else if (score > 60) {
//     explanation = `${title} appears moderately trustworthy.`;
//     if (highlights.length > 0)
//       explanation += ` The following were verified: ${highlights.join(", ")}.`;
//     if (suppressed.length > 0)
//       explanation += ` However, ${suppressed.join(", ")} could not be fully confirmed, which slightly reduces confidence.`;
//   } else {
//     explanation = `${title} requires additional verification before it can be fully trusted.`;
//     if (suppressed.length > 0)
//       explanation += ` The following signals are unverified: ${suppressed.join(", ")}.`;
//     if (!issuer)
//       explanation += ` No issuing institution was found in the certificate metadata.`;
//     if (!recipient)
//       explanation += ` The recipient identity could not be determined.`;
//   }

//   return {
//     trust_score: score,
//     verdict,
//     explanation,
//   };
// }
// }






// import { Injectable } from "@nestjs/common";

// @Injectable()
// export class ExplanationAgentService {

//   async explain(metadata: any, presentation: any) {
//     const highlights: string[] = presentation.highlights || [];
//     const suppressed: string[] = presentation.suppressed || [];
//     const type = (metadata.type || metadata.category || "").toLowerCase();

//     // Score calculation
//     let score = 50;

//     if (highlights.includes("Recipient Identity Present")) score += 25;

//     // Award +25 for whichever institution-type signal is verified
//     if (
//       highlights.includes("Institution Verified") ||
//       highlights.includes("Employer Verified") ||
//       highlights.includes("Company Verified") ||
//       highlights.includes("Organizer Verified") ||
//       highlights.includes("Authority Verified")
//     ) score += 25;

//     // Penalise if the institution-type signal is missing
//     if (
//       suppressed.includes("Institution Not Verified") ||
//       suppressed.includes("Employer Not Verified") ||
//       suppressed.includes("Company Not Verified") ||
//       suppressed.includes("Organizer Not Verified") ||
//       suppressed.includes("Authority Not Verified")
//     ) score -= 20;

//     score = Math.max(0, Math.min(100, score));

//     const verdict =
//       score > 80 ? "Highly Trustworthy"
//       : score > 60 ? "Moderately Trustworthy"
//       : "Needs Verification";

//     const title    = metadata.title     || "This certificate";
//     const issuer   = metadata.issuer    || null;
//     const recipient = metadata.recipient || null;
//     const date     = metadata.date      || null;

//     // Type-specific issuer label for explanation text
//     const issuerLabel =
//       type === "employment"  ? "employer"
//       : type === "competition" ? "organizer"
//       : type === "compliance"  ? "authority"
//       : "institution";

//     let explanation = "";

//     if (score > 80) {
//       explanation = `${title} is considered highly trustworthy.`;
//       if (issuer)    explanation += ` It was issued by ${issuer},`;
//       if (recipient) explanation += ` awarded to ${recipient}`;
//       if (date)      explanation += ` on ${date}`;
//       explanation += ".";
//       if (issuer)    explanation += ` The issuing ${issuerLabel} has been identified, which confirms the certificate's authenticity.`;
//       if (recipient) explanation += ` The recipient's identity is present and traceable.`;

//       // Employment-specific note
//       if (type === "employment" && issuer) {
//         explanation += ` Employment details have been verified against the issuing organization.`;
//       }

//     } else if (score > 60) {
//       explanation = `${title} appears moderately trustworthy.`;
//       if (highlights.length > 0)
//         explanation += ` The following were verified: ${highlights.join(", ")}.`;
//       if (suppressed.length > 0)
//         explanation += ` However, ${suppressed.join(", ")} could not be fully confirmed, which slightly reduces confidence.`;

//     } else {
//       explanation = `${title} requires additional verification before it can be fully trusted.`;
//       if (suppressed.length > 0)
//         explanation += ` The following signals are unverified: ${suppressed.join(", ")}.`;
//       if (!issuer)
//         explanation += ` No issuing ${issuerLabel} was found in the certificate metadata.`;
//       if (!recipient)
//         explanation += ` The recipient identity could not be determined.`;
//     }

//     return { trust_score: score, verdict, explanation };
//   }
// }




import { Injectable } from "@nestjs/common";
import { PresentationResult } from "./presentation-agent.service";

@Injectable()
export class ExplanationAgentService {

  async explain(metadata: any, presentation: PresentationResult) {
    const highlights = presentation.highlights || [];
    const suppressed = presentation.suppressed || [];
    const severity = presentation.severity || "warning";
    const type = (metadata.type || metadata.category || "").toLowerCase();

    // Trust score
    let score = 50;
    if (highlights.includes("Recipient Identity Present")) score += 25;
    if (
      highlights.includes("Institution Verified") ||
      highlights.includes("Employer Verified") ||
      highlights.includes("Company Verified") ||
      highlights.includes("Organizer Verified") ||
      highlights.includes("Authority Verified")
    ) score += 25;
    if (
      suppressed.includes("Institution Not Verified") ||
      suppressed.includes("Employer Not Verified") ||
      suppressed.includes("Company Not Verified") ||
      suppressed.includes("Organizer Not Verified") ||
      suppressed.includes("Authority Not Verified")
    ) score -= 20;
    score = Math.max(0, Math.min(100, score));

    const verdict =
      score > 80 ? "Highly Trustworthy"
      : score > 60 ? "Moderately Trustworthy"
      : "Needs Verification";

    const title     = metadata.title     || "This certificate";
    const issuer    = metadata.issuer    || null;
    const recipient = metadata.recipient || null;
    const date      = metadata.date      || null;

    const issuerLabel =
      type === "employment"  ? "employer"
      : type === "competition" ? "organizer"
      : type === "compliance"  ? "authority"
      : "institution";

    // Explanation — driven by severity from Presentation Agent
    let explanation = "";

    if (severity === "success") {
      explanation = `${title} is considered highly trustworthy.`;
      if (issuer)    explanation += ` It was issued by ${issuer},`;
      if (recipient) explanation += ` awarded to ${recipient}`;
      if (date)      explanation += ` on ${date}`;
      explanation += ".";
      explanation += ` The issuing ${issuerLabel} has been identified, which confirms the certificate's authenticity.`;
      explanation += ` The recipient's identity is present and traceable.`;
      if (type === "employment" && issuer) {
        explanation += ` Employment details have been verified against the issuing organization.`;
      }
    } else if (severity === "warning") {
      explanation = `${title} appears moderately trustworthy.`;
      if (highlights.length > 0)
        explanation += ` The following were confirmed: ${highlights.join(", ")}.`;
      if (suppressed.length > 0)
        explanation += ` However, ${suppressed.join(", ")} could not be fully confirmed, which reduces confidence.`;
    } else {
      explanation = `${title} requires additional verification before it can be trusted.`;
      if (suppressed.length > 0)
        explanation += ` The following signals are missing: ${suppressed.join(", ")}.`;
      if (!issuer)
        explanation += ` No issuing ${issuerLabel} was found in the certificate metadata.`;
      if (!recipient)
        explanation += ` The recipient identity could not be determined.`;
      explanation += ` A human verifier should review this certificate before accepting it.`;
    }

    return { trust_score: score, verdict, explanation, primary_message: presentation.primary_message, severity };
  }
}