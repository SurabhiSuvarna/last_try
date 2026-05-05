import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { InjectRepository } from '@nestjs/typeorm';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Repository } from 'typeorm';
import { User } from '../users/user.entity';
import { ethers } from 'ethers';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET || 'dev-secret'
    });

    console.log('[JwtStrategy] Using secret:', process.env.JWT_SECRET ? 'FROM_ENV' : 'dev-secret');
  }

  async validate(payload: {
    user_id: string;
    wallet?: string;
    role?: string;
    email?: string;
    auth_method?: 'embedded' | 'external';
    session_version?: number;
    sub?: string;
  }) {
    const user = await this.userRepo.findOne({ where: { user_id: payload.user_id } });
    if (!user || !user.is_active) {
      throw new UnauthorizedException('Account is inactive or missing');
    }

    if (payload.session_version !== user.session_version) {
      throw new UnauthorizedException('Session has been invalidated');
    }

    const resolvedWallet = user.wallet_address ? ethers.getAddress(user.wallet_address) : payload.wallet;

    return {
      user_id: user.user_id,
      role: user.role,
      email: user.email,
      wallet: resolvedWallet,
      auth_method: payload.auth_method,
      sub: payload.sub,
    };
  }
}