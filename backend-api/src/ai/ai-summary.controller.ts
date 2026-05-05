import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  BadRequestException,
} from "@nestjs/common";

import { AiSummaryService } from "./ai-summary.service";

@Controller("ai/summary")
export class AiSummaryController {
  constructor(private readonly service: AiSummaryService) {}

  // ── Named GET routes MUST come before root @Get() ─────────────────────────

  @Get("certs")
  async testCertificates(
    @Query("email") email?: string,
    @Query("wallet") wallet?: string
  ) {
    return this.service.getCertificates(email, wallet);
  }

  // Matches frontend: GET /ai/summary/org-insights?org_user_id=...
  @Get("org-insights")
  async orgInsights() {
    return this.service.getOrganizationInsights();
  }

  // ── Root @Get() last ───────────────────────────────────────────────────────

  @Get()
  async get(
    @Query("email") email?: string,
    @Query("wallet") wallet?: string
  ) {
    const existing = await this.service.getByEmailOrWallet(email, wallet);

    return {
      summary: existing?.summary ?? null,
      email,
      wallet_address: wallet,
    };
  }

  // ── POST routes ────────────────────────────────────────────────────────────

  @Post()
  async save(
    @Body()
    body: {
      email?: string;
      wallet_address?: string;
      summary: string;
    }
  ) {
    if (!body.summary)
      throw new BadRequestException("summary required");

    return this.service.saveSummary(body);
  }

  @Post("generate")
  async generate(
    @Body()
    body: {
      email?: string;
      wallet?: string;
    }
  ) {
    if (!body.email && !body.wallet)
      throw new BadRequestException("email or wallet required");

    const summary = await this.service.generateSummaryFromCertificates(
      body.email,
      body.wallet
    );

    const saved = await this.service.getByEmailOrWallet(
      body.email,
      body.wallet
    );

    return saved ?? { summary };
  }
}