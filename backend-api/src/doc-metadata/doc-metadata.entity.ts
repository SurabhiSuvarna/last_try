import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

@Entity('doc_metadata')
export class DocMetadata {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** asset.asset_id of the source document */
  @Index()
  @Column({ name: 'document_id', unique: true })
  document_id: string;

  @Column({ name: 'owner_email', nullable: true })
  owner_email: string;

  @Column({ nullable: true })
  title: string;

  @Column({ nullable: true })
  issuer: string;

  /** ISO date string, e.g. "2023-06-15" */
  @Column({ nullable: true })
  date: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  /** Array of normalised skill strings, e.g. ["java", "spring boot"] */
  @Column({ type: 'jsonb', nullable: true, default: [] })
  skills: string[];

  @Column({ name: 'extracted_text', type: 'text', nullable: true })
  extracted_text: string;

  /** 0.0 – 1.0 extraction confidence */
  @Column({
    name: 'confidence_score',
    type: 'float',
    nullable: true,
    default: 0,
  })
  confidence_score: number;

  @CreateDateColumn({ name: 'created_at' })
  created_at: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updated_at: Date;
}