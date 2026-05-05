import {
  Body,
  Controller,
  Delete,
  Get,
  NotImplementedException,
  Patch,
  Post,
  Request,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import type { Request as ExpressRequest } from 'express';

import { AuthService } from './auth.service';
import { WalletAuthDto } from './dto/wallet-auth.dto';
import { CompleteProfileDto } from './dto/complete-profile.dto';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RequestEmailOtpDto } from './dto/request-email-otp.dto';
import { VerifyEmailOtpDto } from './dto/verify-email-otp.dto';
import { WalletMigrationNonceDto } from './dto/wallet-migration-nonce.dto';
import { WalletMigrationCompleteDto } from './dto/wallet-migration-complete.dto';
import { WithdrawConsentDto } from './dto/withdraw-consent.dto';

interface JwtRequestUser {
  user_id: string;
  role?: string;
  email?: string;
  wallet?: string;
}

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  private extractDomain(req: ExpressRequest): string {
    const origin = req.headers.origin;
    if (typeof origin === 'string' && origin.trim()) {
      try {
        return new URL(origin).host.toLowerCase();
      } catch {
        // fallback handled below
      }
    }

    const host = req.headers.host;
    if (typeof host === 'string' && host.trim()) {
      return host.toLowerCase();
    }

    return 'unknown';
  }

  private extractClientIp(req: ExpressRequest): string {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.trim()) {
      return forwarded.split(',')[0].trim();
    }

    if (Array.isArray(forwarded) && forwarded.length > 0) {
      return forwarded[0];
    }

    return req.ip || req.socket.remoteAddress || 'unknown';
  }

  private requestContext(req: ExpressRequest) {
    return {
      domain: this.extractDomain(req),
      clientIp: this.extractClientIp(req),
    };
  }

  @Post('register')
  async register() {
    throw new NotImplementedException('Password-based registration disabled. Use wallet-based auth.');
  }

  @Post('login')
  async login() {
    throw new NotImplementedException('Password-based login disabled. Use wallet-based auth.');
  }

  @Post('wallet/nonce')
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async requestNonce(@Body() dto: WalletAuthDto, @Request() req: ExpressRequest) {
    return this.authService.requestWalletNonce(dto, this.requestContext(req));
  }

  @Post('wallet/login')
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async walletLogin(@Body() dto: WalletAuthDto, @Request() req: ExpressRequest) {
    return this.authService.walletAuth(dto, this.requestContext(req));
  }

  // Backward-compatible route: no signature => nonce; signature => login.
  @Post('wallet')
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async walletAuth(@Body() dto: WalletAuthDto, @Request() req: ExpressRequest) {
    return this.authService.walletAuth(dto, this.requestContext(req));
  }

  @Post('wallet/by-email')
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async requestNonceByEmail(@Body('email') email: string) {
    return this.authService.requestNonceByEmail(email);
  }

  @Post('wallet/migration/nonce')
  @UseGuards(JwtAuthGuard)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async requestMigrationNonce(
    @Request() req: ExpressRequest & { user: JwtRequestUser },
    @Body() dto: WalletMigrationNonceDto
  ) {
    return this.authService.requestMigrationNonce(req.user.user_id, dto, this.requestContext(req));
  }

  @Post('wallet/migration/complete')
  @UseGuards(JwtAuthGuard)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async completeMigration(
    @Request() req: ExpressRequest & { user: JwtRequestUser },
    @Body() dto: WalletMigrationCompleteDto
  ) {
    return this.authService.completeWalletMigration(req.user.user_id, dto, this.requestContext(req));
  }

  @Post('email/request-otp')
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async requestEmailOtp(@Body() dto: RequestEmailOtpDto) {
    return this.authService.requestEmailOtp(dto);
  }

  @Post('email/verify-otp')
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async verifyEmailOtp(@Body() dto: VerifyEmailOtpDto) {
    return this.authService.verifyEmailOtp(dto);
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  async logout(@Request() req: ExpressRequest & { user: JwtRequestUser }) {
    return this.authService.logout(req.user.user_id);
  }

  @Get('session')
  @UseGuards(JwtAuthGuard)
  async session(@Request() req: ExpressRequest & { user: JwtRequestUser }) {
    return this.authService.getSession(req.user.user_id);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async me(@Request() req: ExpressRequest & { user: JwtRequestUser }) {
    return this.authService.getSession(req.user.user_id);
  }

  @Post('consent/withdraw')
  @UseGuards(JwtAuthGuard)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async withdrawConsent(
    @Request() req: ExpressRequest & { user: JwtRequestUser },
    @Body() dto: WithdrawConsentDto
  ) {
    return this.authService.withdrawConsent(req.user.user_id, dto.reason);
  }

  @Patch('profile')
  @UseGuards(JwtAuthGuard)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async completeProfile(
    @Request() req: ExpressRequest & { user: JwtRequestUser },
    @Body() dto: CompleteProfileDto
  ) {
    return this.authService.updateProfile(req.user.user_id, dto);
  }

  @Delete('profile')
  @UseGuards(JwtAuthGuard)
  async deleteProfile(@Request() req: ExpressRequest & { user: JwtRequestUser }) {
    return this.authService.deleteAccount(req.user.user_id);
  }
}
