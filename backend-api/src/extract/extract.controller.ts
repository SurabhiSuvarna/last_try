import {
  Controller, Post, UploadedFile,
  UseInterceptors, BadRequestException, Req,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { ExtractService } from './extract.service';

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function extractPdf(buffer: Buffer): Promise<string> {
  const pdfParse = require('pdf-parse');
  const fn = typeof pdfParse === 'function' ? pdfParse : pdfParse.default;
  const data = await fn(buffer);
  return (data?.text ?? '').trim();
}

async function extractDocx(buffer: Buffer): Promise<string> {
  const mammoth = require('mammoth');
  const result = await mammoth.extractRawText({ buffer });
  return (result?.value ?? '').trim();
}

function detectType(file: Express.Multer.File): 'pdf' | 'docx' | null {
  const mime = file.mimetype ?? '';
  const name = (file.originalname ?? '').toLowerCase();
  if (mime === 'application/pdf' || name.endsWith('.pdf')) return 'pdf';
  if (
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    mime === 'application/msword' ||
    name.endsWith('.docx') ||
    name.endsWith('.doc')
  ) return 'docx';
  return null;
}

// ─── Controller ───────────────────────────────────────────────────────────────

@Controller('extract')
export class ExtractController {
  constructor(private readonly extractService: ExtractService) {}

  // ── Existing endpoint (unchanged) ─────────────────────────────────────────
  @Post('certificate')
  @UseInterceptors(FileInterceptor('file'))
  async extract(
    @UploadedFile() file: Express.Multer.File,
    @Req() req: any,
  ) {
    if (!file) throw new BadRequestException('No file uploaded');
    try {
      const result = await this.extractService.extractCertificate(file, req.user?.email);
      const mapped = this.extractService.mapFields(result.extractedText);
      return { ...result, extracted: mapped };
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : 'Failed to extract certificate',
      );
    }
  }

  // ── New: HR requirements upload for Verification Agent ────────────────────
  @Post('upload-file')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
    }),
  )
  async uploadFile(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('No file provided');

    const type = detectType(file);
    if (!type) {
      throw new BadRequestException(
        'Unsupported file type. Please upload a PDF or DOCX file.',
      );
    }

    let text = '';
    try {
      text = type === 'pdf'
        ? await extractPdf(file.buffer)
        : await extractDocx(file.buffer);
    } catch (err: any) {
      throw new BadRequestException(
        `Failed to extract text: ${err?.message ?? 'unknown error'}`,
      );
    }

    if (!text) {
      throw new BadRequestException(
        'No text could be extracted. The document may be image-based or empty.',
      );
    }

    return { text };
  }
}