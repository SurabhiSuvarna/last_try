import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'wallet_links' })
@Index(['user_id', 'is_active'])
@Index(['primary_wallet_address', 'is_active'], { unique: true })
export class WalletLink {
  @PrimaryGeneratedColumn('uuid', { name: 'link_id' })
  link_id: string;

  @Column({ type: 'uuid', name: 'user_id' })
  user_id: string;

  @Column({ type: 'varchar', length: 255, name: 'legacy_wallet_address' })
  legacy_wallet_address: string;

  @Column({ type: 'varchar', length: 255, name: 'primary_wallet_address' })
  primary_wallet_address: string;

  @Column({ type: 'boolean', name: 'is_active', default: true })
  is_active: boolean;

  @Column({ type: 'timestamptz', name: 'legacy_deprecated_at', nullable: true })
  legacy_deprecated_at: Date | null;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  created_at: Date;
}
