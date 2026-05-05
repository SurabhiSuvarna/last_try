import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity('escalations')
export class Escalation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column() candidate_email: string;
  @Column('text') requirements: string;
  @Column('text') escalation_reason: string;
  @Column('jsonb') report: object;

  @Column({ default: 'PENDING' })
  status: 'PENDING' | 'RESOLVED' | 'ASSIGNED';

  @Column({ nullable: true })
  assigned_to: string;

  @Column({ nullable: true })
  resolution_note: string;

  @CreateDateColumn()
  created_at: Date;
}