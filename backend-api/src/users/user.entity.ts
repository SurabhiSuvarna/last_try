import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn
} from 'typeorm';

export type UserRole =
  | 'OWNER'
  | 'NOMINEE'
  | 'ACCESS_NOMINEE'
  | 'VERIFIER'
  | 'ISSUER'
  | 'REVIEWER'
  | 'ORGANIZATION';

@Entity({ name: 'users' })
export class User {
  @PrimaryGeneratedColumn('uuid', { name: 'user_id' })
  user_id: string;

  @Column({ length: 100, name: 'full_name' })
  full_name: string;

  @Index({ unique: true })
  @Column({ length: 150, name: 'email' })
  email: string;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 255, name: 'wallet_address', nullable: true })
  wallet_address: string | null;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 255, name: 'legacy_wallet_address', nullable: true })
  legacy_wallet_address: string | null;

  @Column({ type: 'timestamptz', name: 'legacy_wallet_deprecated_at', nullable: true })
  legacy_wallet_deprecated_at: Date | null;

  @Column({ type: 'text', name: 'wallet_nonce', nullable: true })
  wallet_nonce: string | null;

  @Column({ type: 'varchar', length: 20, name: 'phone_number', nullable: true })
  phone_number: string | null;


  @Index()
  @Column({ length: 30, name: 'role' })
  role: UserRole;

  @Column({ default: true, name: 'is_active' })
  is_active: boolean;

  @Column({ type: 'integer', name: 'session_version', default: 1 })
  session_version: number;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updated_at: Date;
}
