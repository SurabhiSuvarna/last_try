import {
  Controller,
  Post,
  Get,
  Patch,
  Param,
  Body,
  Query,
  BadRequestException,
  Delete,
} from '@nestjs/common';
import { VerificationService } from './verification.service';
import { CreateVerificationDto } from './dto/create-verification.dto';

@Controller('verifications')
export class VerificationController {
  constructor(private readonly service: VerificationService) {}

  @Post()
  async create(@Body() dto: CreateVerificationDto) {
    if (!dto.issuer_email || !dto.requester_email) {
      throw new BadRequestException('issuer_email and requester_email are required');
    }
    return await this.service.create(dto);
  }

  @Get()
  async list(
    @Query('issuer_email') issuerEmail?: string,
    @Query('requester_email') requesterEmail?: string,
  ) {
    if (issuerEmail) return await this.service.listByIssuerEmail(issuerEmail);
    if (requesterEmail) return await this.service.listByRequesterEmail(requesterEmail);
    throw new BadRequestException('issuer_email or requester_email is required');
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() body: Partial<{ status: 'SENT' | 'PENDING' | 'VERIFIED' | 'REJECTED' }>,
  ) {
    if (!body.status) throw new BadRequestException('status is required');
    const updated = await this.service.updateStatus(id, body.status);
    if (!updated) throw new BadRequestException('Verification not found');
    return updated;
  }

  @Post(':id/view')
  async markViewed(@Param('id') id: string) {
    const updated = await this.service.markViewed(id);
    if (!updated) throw new BadRequestException('Verification not found');
    return updated;
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    const ok = await this.service.remove(id);
    if (!ok) throw new BadRequestException('Verification not found');
    return { deleted: true };
  }

  @Post(':id/remind')
  async remind(@Param('id') id: string) {
    const ok = await this.service.remind(id);
    if (!ok) throw new BadRequestException('Verification not found');
    return { reminded: true };
  }
}