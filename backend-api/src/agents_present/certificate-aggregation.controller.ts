import { Controller, Get, Param, BadRequestException } from "@nestjs/common";
import { CertificateAggregationService } from "./certificate-aggregation.service";

@Controller("agents")
export class CertificateAggregationController {

  constructor(
    private readonly aggregationService: CertificateAggregationService
  ) {}

  /**
   * Get a single certificate metadata
   */
  @Get("certificate/:id")
  async getCertificate(@Param("id") id: string) {

    if (!id) {
      throw new BadRequestException("Certificate ID required");
    }

    const cert = await this.aggregationService.getCertificate(id);

    return cert;
  }

}