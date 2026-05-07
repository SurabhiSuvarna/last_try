// // ─── DTOs for the Document Request Flow ──────────────────────────────────────

// export class CreateTemplateDto {
//     template_name: string;
// }

// export class AddItemsDto {
//     required_docs: string[];   // ["Government ID", "Degree Certificate", ...]
// }

// export class CreateInvitesDto {
//     emails: string[];          // flat list of recipient emails
//     appUrl?: string;           // dynamic frontend url
// }

// export class SubmitDocumentDto {
//     item_id: string;
//     /** Case 1 — share an existing vault asset */
//     asset_id?: string;
//     /** Case 2 — free-text note when user has no existing asset */
//     upload_note?: string;
// }

// export class ShareSessionSelectionDto {
//     item_id: string;
//     asset_id: string;
// }

// export class CreateShareSessionDto {
//     selections: ShareSessionSelectionDto[];
//     /** Defaults to 72 hours if omitted. */
//     expires_in_minutes?: number;
// }

// export class RecordShareProofDto {
//     proof_commitment_hash: string;
//     proof_tx_hash: string;
//     proof_certificate_id?: string;
//     proof_chain_id?: number;
// }

// export class AccessShareSessionDto {
//     access_key: string;
// }

// export class CreateDirectShareSessionDto {
//     asset_ids: string[];
//     /** Defaults to 72 hours if omitted. */
//     expires_in_minutes?: number;
//     /** Optional recipients to email the temporary share link to. */
//     recipient_emails?: string[];
// }

import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsArray,
  IsEmail,
  IsUrl,
  IsUUID,
  IsInt,
  IsPositive,
  IsHash,
  ValidateNested,
  ValidateIf,
  ArrayNotEmpty,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

// ─── Template ────────────────────────────────────────────────────────────────

export class CreateTemplateDto {
  @ApiProperty({ example: 'Engineering Onboarding 2024' })
  @IsString()
  @IsNotEmpty()
  template_name: string;

  @ApiPropertyOptional({
    description: 'Raw job / policy / requirement text used later by the verifier.',
  })
  @IsOptional()
  @IsString()
  job_requirement_text?: string;
}

// ─── Items ────────────────────────────────────────────────────────────────────

export class AddItemsDto {
  @ApiProperty({
    type: [String],
    example: ['Government ID', 'Degree Certificate'],
  })
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  required_docs: string[];
}

// ─── Invites ──────────────────────────────────────────────────────────────────

export class CreateInvitesDto {
  @ApiProperty({
    type: [String],
    example: ['alice@example.com', 'bob@example.com'],
  })
  @IsArray()
  @ArrayNotEmpty()
  @IsEmail({}, { each: true })
  emails: string[];

  @ApiPropertyOptional({
    description: 'Dynamic frontend URL embedded in the invite email.',
    example: 'https://app.example.com',
  })
  @IsOptional()
  @IsUrl()
  appUrl?: string;
}

// ─── Document submission ──────────────────────────────────────────────────────

export class SubmitDocumentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  item_id: string;

  /**
   * Case 1 — share an existing vault asset.
   * Exactly one of asset_id or upload_note must be provided.
   */
  @ApiPropertyOptional({ format: 'uuid' })
  @ValidateIf((o) => !o.upload_note)
  @IsNotEmpty({ message: 'Provide asset_id or upload_note.' })
  @IsUUID()
  asset_id?: string;

  /**
   * Case 2 — free-text note when the user has no existing asset.
   * Exactly one of asset_id or upload_note must be provided.
   */
  @ApiPropertyOptional()
  @ValidateIf((o) => !o.asset_id)
  @IsNotEmpty({ message: 'Provide asset_id or upload_note.' })
  @IsString()
  upload_note?: string;
}

// ─── Share session ────────────────────────────────────────────────────────────

export class ShareSessionSelectionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  item_id: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  asset_id: string;
}

export class CreateShareSessionDto {
  @ApiProperty({ type: [ShareSessionSelectionDto] })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => ShareSessionSelectionDto)
  selections: ShareSessionSelectionDto[];

  /** Defaults to 72 hours (4 320 minutes) if omitted. */
  @ApiPropertyOptional({ default: 4320, minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  expires_in_minutes?: number;
}

// ─── Share proof ──────────────────────────────────────────────────────────────

export class RecordShareProofDto {
  @ApiProperty({ description: 'SHA-256 commitment hash of the share.' })
  @IsString()
  @IsNotEmpty()
  @IsHash('sha256')
  proof_commitment_hash: string;

  @ApiProperty({ description: 'On-chain transaction hash.' })
  @IsString()
  @IsNotEmpty()
  proof_tx_hash: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  proof_certificate_id?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  @IsPositive()
  proof_chain_id?: number;
}

// ─── Session access ───────────────────────────────────────────────────────────

export class AccessShareSessionDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  access_key: string;
}

// ─── Direct share session ─────────────────────────────────────────────────────

export class CreateDirectShareSessionDto {
  @ApiProperty({ type: [String], format: 'uuid' })
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID('all', { each: true })
  asset_ids: string[];

  /** Defaults to 72 hours (4 320 minutes) if omitted. */
  @ApiPropertyOptional({ default: 4320, minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  expires_in_minutes?: number;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsEmail({}, { each: true })
  recipient_emails?: string[];
}