import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class WalletMigrationCompleteDto {
  @IsString()
  @IsNotEmpty()
  legacy_wallet_address: string;

  @IsString()
  @IsNotEmpty()
  primary_wallet_address: string;

  @IsString()
  @IsNotEmpty()
  legacy_signature: string;

  @IsString()
  @IsNotEmpty()
  primary_signature: string;

  @IsString()
  @IsOptional()
  legacy_challenge_id?: string;

  @IsString()
  @IsOptional()
  primary_challenge_id?: string;

  @IsBoolean()
  @IsOptional()
  deprecate_legacy?: boolean;
}
