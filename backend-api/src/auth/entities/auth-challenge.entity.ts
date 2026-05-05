import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

export type AuthChallengePurpose = 'login' | 'migration_legacy' | 'migration_primary';

@Entity({ name: 'auth_challenges' })
@Index(['wallet_address', 'purpose', 'created_at'])
export class AuthChallenge {
  @PrimaryGeneratedColumn('uuid', { name: 'challenge_id' })
  challenge_id: string;

  @Column({ type: 'varchar', length: 255, name: 'wallet_address' })
  wallet_address: string;

  @Column({ type: 'varchar', length: 40, name: 'purpose' })
  purpose: AuthChallengePurpose;

  @Column({ type: 'varchar', length: 255, name: 'domain' })
  domain: string;

  @Column({ type: 'text', name: 'message' })
  message: string;

  @Column({ type: 'varchar', length: 130, name: 'nonce' })
  nonce: string;

  @Column({ type: 'timestamptz', name: 'expires_at' })
  expires_at: Date;

  @Column({ type: 'timestamptz', name: 'used_at', nullable: true })
  used_at: Date | null;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  created_at: Date;
}
