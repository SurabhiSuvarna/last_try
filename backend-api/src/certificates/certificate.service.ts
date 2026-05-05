// import { Injectable } from '@nestjs/common';
// import { InjectRepository } from '@nestjs/typeorm';
// import { Repository } from 'typeorm';
// import { Certificate } from './certificate.entity';

// export interface CreateCertificateDto {
//   asset_id?: string | null;
//   metadata: Record<string, unknown>;
// }

// @Injectable()
// export class CertificateService {
//   constructor(
//     @InjectRepository(Certificate)
//     private readonly certificateRepository: Repository<Certificate>,
//   ) {}

//   async create(dto: CreateCertificateDto): Promise<Certificate> {
//     const certificate = this.certificateRepository.create({
//       asset_id: dto.asset_id ?? null,
//       metadata: dto.metadata ?? {},
//     });
//     return this.certificateRepository.save(certificate);
//   }
// }




// import { Injectable } from '@nestjs/common';
// import { InjectRepository } from '@nestjs/typeorm';
// import { Repository } from 'typeorm';
// import { Certificate } from './certificate.entity';

// export interface CreateCertificateDto {
//   asset_id?: string | null;
//   metadata: Record<string, unknown>;
// }

// @Injectable()
// export class CertificateService {
//   constructor(
//     @InjectRepository(Certificate)
//     private readonly certificateRepository: Repository<Certificate>,
//   ) {}

//   async create(dto: CreateCertificateDto): Promise<Certificate> {
//     const commitmentHash = dto.metadata?.commitmentHash as string | undefined;

//     // ✅ If a record with the same commitmentHash already exists, merge metadata
//     // into it rather than inserting a duplicate row.
//     if (commitmentHash) {
//       const existing = await this.certificateRepository
//         .createQueryBuilder('c')
//         .where("c.metadata->>'commitmentHash' = :hash", { hash: commitmentHash })
//         .getOne();

//       if (existing) {
//         // Merge: existing metadata is overwritten by the new (richer) payload
//         existing.metadata = { ...existing.metadata, ...dto.metadata };
//         if (dto.asset_id) existing.asset_id = dto.asset_id;
//         return this.certificateRepository.save(existing);
//       }
//     }

//     const certificate = this.certificateRepository.create({
//       asset_id: dto.asset_id ?? null,
//       metadata: dto.metadata ?? {},
//     });
//     return this.certificateRepository.save(certificate);
//   }
// }


import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Certificate } from './certificate.entity';

export interface CreateCertificateDto {
  asset_id?: string | null;
  metadata: Record<string, unknown>;
}

@Injectable()
export class CertificateService {
  constructor(
    @InjectRepository(Certificate)
    private readonly certificateRepository: Repository<Certificate>,
  ) {}

  async findByAssetId(asset_id: string): Promise<Certificate | null> {
    return this.certificateRepository.findOne({ where: { asset_id } });
  }

  async update(id: string, data: { metadata: Record<string, unknown> }): Promise<Certificate> {
    const existing = await this.certificateRepository.findOne({ where: { id } });
    if (!existing) throw new Error(`Certificate ${id} not found`);
    existing.metadata = data.metadata;
    return this.certificateRepository.save(existing);
  }

  async create(dto: CreateCertificateDto): Promise<Certificate> {
    const commitmentHash = dto.metadata?.commitmentHash as string | undefined;

    // ── Dedup by commitmentHash ────────────────────────────────────────────
    if (commitmentHash) {
      const existing = await this.certificateRepository
        .createQueryBuilder('c')
        .where("c.metadata->>'commitmentHash' = :hash", { hash: commitmentHash })
        .getOne();

      if (existing) {
        existing.metadata = { ...existing.metadata, ...dto.metadata };
        if (dto.asset_id) existing.asset_id = dto.asset_id;
        return this.certificateRepository.save(existing);
      }
    }

    // ── Dedup by asset_id ─────────────────────────────────────────────────
    if (dto.asset_id) {
      const existingByAsset = await this.certificateRepository.findOne({
        where: { asset_id: dto.asset_id },
      });
      if (existingByAsset) {
        existingByAsset.metadata = { ...existingByAsset.metadata, ...dto.metadata };
        return this.certificateRepository.save(existingByAsset);
      }
    }

    const certificate = this.certificateRepository.create({
      asset_id: dto.asset_id ?? null,
      metadata: dto.metadata ?? {},
    });
    return this.certificateRepository.save(certificate);
  }
}