import { IsEmail, IsIn, IsOptional, IsString, Length } from 'class-validator';
import { UserRole } from '../../users/user.entity';

const SIGNUP_ROLES: UserRole[] = ['OWNER', 'ISSUER', 'VERIFIER'];

export class VerifyEmailOtpDto {
  @IsEmail()
  email: string;

  @IsString()
  @Length(6, 6)
  otp: string;

  @IsOptional()
  @IsIn(SIGNUP_ROLES)
  role?: UserRole;
}

