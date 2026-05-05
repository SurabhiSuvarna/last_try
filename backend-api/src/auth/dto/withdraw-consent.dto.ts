import { IsOptional, IsString, MaxLength } from 'class-validator';

export class WithdrawConsentDto {
  @IsString()
  @IsOptional()
  @MaxLength(500)
  reason?: string;
}
