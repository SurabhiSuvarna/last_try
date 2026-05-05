// import { Controller, Get, Param } from "@nestjs/common";
// import { CertificateAggregationService } from "./certificate-aggregation.service";
// import { ValidationDiscoveryService } from "./validation-discovery.service";
// import { ValidationExecutionService } from "./validation-execution.service";
// import { TrustScoringService } from "./trust-scoring.service";
// import { PresentationAgentService } from "./presentation-agent.service";
// import { ExplanationAgentService } from "./explanation-agent.service";

// @Controller("agents")
// export class VerificationAgentController {

//   constructor(
//     private readonly aggregation: CertificateAggregationService,
//     private readonly discovery: ValidationDiscoveryService,
//     private readonly executor: ValidationExecutionService,
//     private readonly scoring: TrustScoringService,
//     private readonly presentation: PresentationAgentService,
//     private readonly explanation: ExplanationAgentService
//   ) {}

//   @Get("analyze/:certificateId")
//   async analyze(@Param("certificateId") certificateId: string) {

//     const certs = await this.aggregation.aggregateUserCertificates();

//     const cert = certs.find(c => c.asset_id === certificateId);

//     if (!cert) return { error: "Certificate not found" };

//     const discovery =
//       await this.discovery.discoverValidations(cert.metadata);

//     const validations =
//       this.executor.runValidations(
//         discovery.required_validations ?? [],
//         cert.metadata
//       );

//     const score =
//       this.scoring.calculateScore(validations);

//     const presentation =
//       this.presentation.buildPresentation(validations);

//     const explanation =
//       await this.explanation.explainTrust(
//         validations,
//         score.trust_score
//       );

//     return {
//       certificate_type: discovery.certificate_type,
//       validations,
//       trust_score: score.trust_score,
//       verdict: score.verdict,
//       highlights: presentation.highlights,
//       suppressed: presentation.suppressed,
//       explanation
//     };

//   }

// }


import { Controller, Get, Post, Param, Body } from "@nestjs/common";
import { CertificateAggregationService } from "./certificate-aggregation.service";
import { ValidationDiscoveryService } from "./validation-discovery.service";
import { PresentationAgentService } from "./presentation-agent.service";
import { ExplanationAgentService } from "./explanation-agent.service";


@Controller("agents")
export class VerificationAgentController {

  constructor(
    private readonly aggregation: CertificateAggregationService,
    private readonly validationDiscovery: ValidationDiscoveryService,
    private readonly presentationAgent: PresentationAgentService,
    private readonly explanationAgent: ExplanationAgentService,
  ) {}

  /**
   * Analyze a single certificate
   */
 @Get("analyze/:id")
async analyze(@Param("id") id: string) {

  // Get single certificate metadata
  const cert = await this.aggregation.getCertificate(id);

  // If not found — return a graceful fallback instead of erroring
  if (!cert) {
    return {
      certificate_id: id,
      title: "Unknown Certificate",
      issuer: null,
      recipient: null,
      type: "unknown",
      required_validations: [],
      highlights: [],
      suppressed: ["Recipient Identity Missing", "Institution Not Verified"],
      signals: [
        { label: "Recipient Identity Missing", status: "unverified", severity: "critical", color: "red" },
        { label: "Institution Not Verified", status: "unverified", severity: "critical", color: "red" },
      ],
      severity: "critical",
      primary_message: "Certificate metadata could not be found.",
      explanation: {
        trust_score: 30,
        verdict: "Needs Verification",
        explanation: "This certificate could not be analyzed because its metadata was not found in the system.",
        severity: "critical",
        primary_message: "Certificate metadata could not be found.",
      },
    };
  }

  const metadata = cert.metadata;

  // Discover validations
  const discovery = await this.validationDiscovery.discoverValidations(metadata);

  // Presentation agent — pass type so it uses correct signal names
  const enrichedMetadata = { ...metadata, type: discovery.certificate_type };

  const presentation = await this.presentationAgent.present(enrichedMetadata);

  // Explanation agent — driven by severity from Presentation Agent
  const explanation = await this.explanationAgent.explain(enrichedMetadata, presentation);

  return {
    certificate_id: cert.asset_id,
    title: metadata.title,
    issuer: metadata.issuer,
    recipient: metadata.recipient,
    type: discovery.certificate_type,
    required_validations: discovery.required_validations,
    highlights: presentation.highlights,
    suppressed: presentation.suppressed,
    signals: presentation.signals,
    severity: presentation.severity,
    primary_message: presentation.primary_message,
    explanation,
  };
}


  @Post("market-insight")
async getMarketInsight(@Body() body: { certificates: Array<{ title: string; type?: string }> }) {
  if (!body?.certificates?.length) {
    return { market_insight: null };
  }

  const market_insight = await this.presentationAgent.getMarketInsight(body.certificates);

  return { market_insight };
}

}