import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  BadRequestException,
  Patch,
  Param,
  Delete,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CertificateRequestService } from './certificate-request.service';
import { CreateRequestDto } from './dto/create-request.dto';
import { User } from '../users/user.entity';

@Controller('requests')
export class CertificateRequestController {
  constructor(
    private readonly service: CertificateRequestService,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  // ✅ Look up holder wallet address by email
  @Get('holder-wallet')
  async getHolderWallet(@Query('email') email: string) {
    if (!email) throw new BadRequestException('email is required');
    const user = await this.userRepo.findOne({ where: { email } });
    if (!user) throw new BadRequestException('User not found');
    return { wallet_address: user.wallet_address };
  }

  @Post()
  async create(@Body() dto: CreateRequestDto) {
    if (!dto.issuer_email || !dto.requester_email || !dto.requester_fullname || !dto.description) {
      throw new BadRequestException(
        'issuer_email, requester_fullname, requester_email, description are required',
      );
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
    throw new BadRequestException('issuer_email or requester_email query param is required');
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() body: Partial<{ status: 'PENDING' | 'APPROVED' | 'REJECTED'; description: string }>,
  ) {
    if (!body.status && typeof body.description !== 'string') {
      throw new BadRequestException('status or description required');
    }
    const updated = await this.service.update(id, body);
    if (!updated) throw new BadRequestException('Request not found');
    return updated;
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    const ok = await this.service.remove(id);
    if (!ok) throw new BadRequestException('Request not found');
    return { deleted: true };
  }
}