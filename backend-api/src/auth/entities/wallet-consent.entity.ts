import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'wallet_consents' })
@Index(['wallet_address', 'consent_version'])
export class WalletConsent {
  @PrimaryGeneratedColumn('uuid', { name: 'consent_id' })
  consent_id: string;

  @Column({ type: 'varchar', length: 255, name: 'wallet_address' })
  wallet_address: string;

  @Column({ type: 'varchar', length: 32, name: 'consent_version' })
  consent_version: string;

  @Column({ type: 'varchar', length: 128, name: 'consent_hash' })
  consent_hash: string;

  @CreateDateColumn({ type: 'timestamptz', name: 'accepted_at' })
  accepted_at: Date;

  @Column({ type: 'timestamptz', name: 'withdrawn_at', nullable: true })
  withdrawn_at: Date | null;
}
