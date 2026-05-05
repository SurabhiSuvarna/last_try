import { IsIn, IsNotEmpty, IsString } from 'class-validator';

export class WalletMigrationNonceDto {
  @IsString()
  @IsNotEmpty()
  wallet_address: string;

  @IsString()
  @IsIn(['legacy', 'primary'])
  stage: 'legacy' | 'primary';
}
