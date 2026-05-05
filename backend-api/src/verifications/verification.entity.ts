import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity({ name: 'certificate_verifications' })
export class Verification {
  @PrimaryGeneratedColumn('uuid', { name: 'verification_id' })
  verification_id: string;

  @Index()
  @Column({ type: 'uuid', name: 'request_id', nullable: true })
  request_id: string | null;

  @Index()
  @Column({ type: 'uuid', name: 'asset_id', nullable: true })
  asset_id: string | null;

  @Index()
  @Column({ type: 'varchar', length: 255, name: 'issuer_email' })
  issuer_email: string;

  @Index()
  @Column({ type: 'varchar', length: 255, name: 'requester_email' })
  requester_email: string;

  // @Column({ type: 'varchar', length: 255, nullable: true, name: 'requester_fullname' })
  // requester_fullname: string | null;

  // @Column({ type: 'text', nullable: true, name: 'description' })
  // description: string | null;

  @Column({ type: 'varchar', length: 20, name: 'status', default: 'SENT' })
  status: 'SENT' | 'PENDING' | 'VERIFIED' | 'REJECTED';

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updated_at: Date;
}