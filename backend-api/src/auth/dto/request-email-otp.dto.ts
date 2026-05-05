import { IsEmail, IsIn, IsOptional } from 'class-validator';
import { UserRole } from '../../users/user.entity';

const SIGNUP_ROLES: UserRole[] = ['OWNER', 'ISSUER', 'VERIFIER'];

export class RequestEmailOtpDto {
  @IsEmail()
  email: string;

  @IsOptional()
  @IsIn(SIGNUP_ROLES)
  role?: UserRole;
}

