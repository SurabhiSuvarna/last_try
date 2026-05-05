import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity({ name: 'certificate_requests' })
export class CertificateRequest {
  @PrimaryGeneratedColumn('uuid', { name: 'request_id' })
  request_id: string;

  @Column({ type: 'uuid', nullable: true })
  requester_id: string | null;

  @Column({ type: 'uuid', nullable: true })
  issuer_id: string | null;

  @Column({ type: 'varchar', length: 255 })
  requester_fullname: string;

  @Column({ type: 'varchar', length: 255 })
  requester_email: string;

  @Column({ type: 'varchar', length: 255 })
  issuer_email: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'uuid', nullable: true })
  asset_id: string | null;

  @Column({ type: 'varchar', length: 50, default: 'PENDING' })
  status: 'PENDING' | 'APPROVED' | 'REJECTED';

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}