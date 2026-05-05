import { IsString, IsNotEmpty, IsOptional, MaxLength, IsEmail, IsIn, Length } from 'class-validator';
import { UserRole } from '../../users/user.entity';

const ROLES: UserRole[] = [
  'OWNER',
  'NOMINEE',
  'ACCESS_NOMINEE',
  'VERIFIER',
  'ISSUER',
  'REVIEWER',
  'ORGANIZATION',
];

export class WalletAuthDto {
  @IsString()
  @IsNotEmpty()
  wallet_address: string;

  @IsString()
  @IsOptional()
  signature?: string;

  @IsString()
  @IsOptional()
  challenge_id?: string;

  @IsString()
  @IsOptional()
  @IsIn(['embedded', 'external'])
  auth_method?: 'embedded' | 'external';

  @IsString()
  @IsOptional()
  @MaxLength(32)
  consent_version?: string;

  @IsString()
  @IsOptional()
  @Length(16, 128)
  consent_hash?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  full_name?: string;

  @IsString()
  @IsOptional()
  @IsEmail()
  email?: string;

  @IsString()
  @IsOptional()
  phone_number?: string;

  @IsString()
  @IsOptional()
  @IsIn(ROLES)
  role?: UserRole;
} 
