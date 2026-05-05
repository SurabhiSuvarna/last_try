import {
  Controller,
  Post,
  Body,
  BadRequestException,
  HttpCode,
  HttpStatus,
} from "@nestjs/common";

import {
  IssueCertificateDto,
  CertificateRegistrationResponseDto,
} from "./dto/certificate-write.dto";

@Controller("certificates")
export class CertificateWriteController {
  /*//////////////////////////////////////////////////////////////
                            ISSUE
  //////////////////////////////////////////////////////////////*/

  @Post()
  @HttpCode(HttpStatus.CREATED)
  issue(
    @Body() dto: IssueCertificateDto,
  ): CertificateRegistrationResponseDto {
    if (!/^0x[a-fA-F0-9]{64}$/.test(dto.commitmentHash)) {
      throw new BadRequestException("Invalid commitment hash");
    }

    // Registration-only endpoint: frontend wallet performs on-chain issuance.
    return {
      accepted: true,
      commitmentHash: dto.commitmentHash,
    };
  }
}
