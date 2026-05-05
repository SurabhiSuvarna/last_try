
import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import * as fs from 'fs';
import { AiSummaryService } from '../ai/ai-summary.service';
import * as path from 'path';
const sharp = require('sharp');
const pdfParse = require('pdf-parse');
const { createWorker } = require('tesseract.js');
const { execSync } = require('child_process');

@Injectable()
export class ExtractService {
  private readonly logger = new Logger('ExtractService');
  constructor(
    private readonly aiSummaryService: AiSummaryService,
  ) {}

  async extractCertificate(file: Express.Multer.File, issuerEmail?: string) {
    this.logger.log('📄 Extracting: ' + file.originalname);

    try {
      const storageDir = path.join(process.cwd(), 'storage');
      if (!fs.existsSync(storageDir)) {
        fs.mkdirSync(storageDir, { recursive: true });
        this.logger.log('📁 Created storage directory');
      }

      const tmpDir = path.join(storageDir, 'tmp');
      if (!fs.existsSync(tmpDir)) {
        fs.mkdirSync(tmpDir, { recursive: true });
      }

      const allowed = ['application/pdf', 'image/png', 'image/jpeg'];
      const mime = file.mimetype || '';
      if (!allowed.includes(mime)) {
        const lower = (file.originalname || '').toLowerCase();
        if (!(/\.(pdf|png|jpe?g)$/.test(lower))) {
          throw new BadRequestException('Unsupported file type. Allowed: PDF, PNG, JPG, JPEG');
        }
      }

      let text = '';
      let method: 'pdf_text' | 'ocr_image' | 'ocr_cli' = 'ocr_image';
      let confidence = 0;
      let low = false;

      if (mime === 'application/pdf' || /\.(pdf)$/i.test(file.originalname || '')) {
        try {
          let pdfData: any = null;
          if (typeof pdfParse === 'function') {
            pdfData = await pdfParse(file.buffer);
          } else if (pdfParse && typeof pdfParse.default === 'function') {
            pdfData = await pdfParse.default(file.buffer);
          }
          if (pdfData && typeof pdfData.text === 'string') {
            const candidate = pdfData.text.trim();
            if (candidate.length > 150 && this.looksLikeReadableEnglish(candidate)) {
              text = candidate;
              method = 'pdf_text';
              confidence = 1.0;
              this.logger.log('🔎 Using PDF text layer, length=' + text.length);
            }
          }
        } catch (e) {
          this.logger.debug('pdf-parse failed: ' + (e?.message || e));
        }
      }

      if (!text) {
        let imageBuffer: Buffer | null = null;
        if (mime === 'application/pdf' || /\.(pdf)$/i.test(file.originalname || '')) {
          imageBuffer = await this.rasterizePdfToPng(file.buffer, tmpDir).catch(() => null);
        } else {
          imageBuffer = file.buffer;
        }
        if (imageBuffer) {
          const preprocessed = await this.preprocessForOcr(imageBuffer).catch(() => imageBuffer as Buffer);
          const ocr = await this.runTesseractWithConfig(preprocessed, { oem: 1, psm: 6, lang: 'eng', dpi: 300 }).catch(() => ({ text: '', confidence: 0 }));
          text = ocr.text || '';
          confidence = ocr.confidence || 0;
          method = 'ocr_image';
          if (!text || !text.trim()) {
            this.logger.log('🔁 Trying CLI OCR fallback (tesseract + pdftoppm)');
            const cliText = await this.runTesseractCLI(file, preprocessed).catch(() => '');
            if (cliText && cliText.trim()) {
              text = cliText;
              method = 'ocr_cli';
              confidence = 0.65;
            }
          }
          const noiseScore = this.computeNoiseScore(text);
          if (confidence < 0.7 || noiseScore > 0.6 || text.trim().length < 100) {
            low = true;
          }
        }
      }

      if (!text || !text.trim()) {
        this.logger.warn('No text extracted from file: ' + file.originalname);
        throw new BadRequestException('No text extracted from file');
      }

      this.logger.log('========== EXTRACTED TEXT (first 800 chars) ==========' + '\n' + text.substring(0, 800));

      const cleanedText = this.cleanAndNormalize(text);
      let metadata = await this.aiSummaryService.extractCertificateMetadata(cleanedText);

      // Inject issuer if AI didn't detect one
      if (!metadata.issuer && issuerEmail) {
        metadata.issuer = issuerEmail;
      }

      this.logger.log("===== AI METADATA =====");
      this.logger.log(JSON.stringify(metadata, null, 2));

      // ── Certificate is NOT saved here ────────────────────────────────────
      // Saving to the certificates table is handled explicitly by the caller
      // (IssuerUploadCertificatePage → POST /certificates/record) with the
      // full enriched metadata. Saving here would create a duplicate record.
      // ─────────────────────────────────────────────────────────────────────

      this.logger.log('========== CLEANED TEXT (first 800 chars) ==========' + '\n' + cleanedText.substring(0, 800));

      const outDir = path.join(process.cwd(), 'storage/extracted');
      if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

      const rawFile = `raw_${Date.now()}.txt`;
      try {
        fs.writeFileSync(path.join(outDir, rawFile), cleanedText);
      } catch (e) {
        this.logger.warn('Could not write extracted file: ' + (e?.message || e));
      }

      return {
        success: true,
        metadata,
        method,
        confidence,
        confidenceLabel: low ? 'LOW_CONFIDENCE' : 'HIGH_CONFIDENCE',
        rawFile,
        extractedText: cleanedText,
      };

    } catch (err: any) {
      this.logger.error('Extraction error: ' + (err?.stack || err));
      throw err;
    }
  }

  private async runTesseract(imageBuffer: Buffer, psm?: string): Promise<string> {
    try {
      if (typeof createWorker === 'function') {
        const maybeWorker = createWorker();
        if (maybeWorker && typeof maybeWorker.load === 'function') {
          const worker = maybeWorker;
          try {
            await worker.load();
            await worker.loadLanguage('eng');
            await worker.initialize('eng');
            if (psm) {
              try { await worker.setParameters({ tessedit_pagesegmode: psm }); } catch (e) { this.logger.debug('setParameters failed: ' + (e?.message || e)); }
            }
            if (!imageBuffer || imageBuffer.length === 0) {
              throw new Error('Invalid image buffer');
            }
            const { data } = await worker.recognize(imageBuffer);
            return data?.text || '';
          } catch (workerErr) {
            this.logger.warn('Worker recognition failed: ' + (workerErr?.message || workerErr));
            return '';
          } finally {
            try { await worker.terminate(); } catch (e) {
              this.logger.debug('Worker terminate error: ' + (e?.message || e));
            }
          }
        }
        if (maybeWorker && typeof maybeWorker.recognize === 'function') {
          try {
            const res = await maybeWorker.recognize(imageBuffer, 'eng');
            return (res?.data?.text) || res?.text || '';
          } catch (e) {
            this.logger.warn('Direct recognize failed: ' + (e?.message || e));
            return '';
          }
        }
      }

      const tesseractModule: any = require('tesseract.js');
      if (tesseractModule && typeof tesseractModule.recognize === 'function') {
        try {
          const r = await tesseractModule.recognize(imageBuffer, 'eng');
          return (r?.data?.text) || r?.text || '';
        } catch (e) {
          this.logger.warn('Module recognize failed: ' + (e?.message || e));
          return '';
        }
      }

      throw new Error('No usable tesseract.js API found');
    } catch (e) {
      this.logger.warn('Tesseract runtime error: ' + (e?.message || e));
      return '';
    }
  }

  private async runTesseractCLI(file: Express.Multer.File, imageBuffer?: Buffer): Promise<string> {
    const tmpDir = path.join(process.cwd(), 'storage', 'tmp');
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
    const ts = Date.now();
    const tmpImage = path.join(tmpDir, `ocr_${ts}.png`);
    const tmpPdf = path.join(tmpDir, `ocr_${ts}.pdf`);
    const outTxt = path.join(tmpDir, `ocr_${ts}_out.txt`);

    try {
      if (file.mimetype === 'application/pdf') {
        try {
          fs.writeFileSync(tmpPdf, file.buffer);
          execSync(`pdftoppm -r 300 -png "${tmpPdf}" "${tmpImage.replace(/\\.png$/, '')}"`, { stdio: 'ignore' });
          const first = tmpImage;
          if (!fs.existsSync(first)) {
            const alt = tmpImage.replace(/\\.png$/, '-1.png');
            if (fs.existsSync(alt)) fs.copyFileSync(alt, tmpImage);
          }
        } catch (e) {
          this.logger.debug('pdftoppm not available or failed: ' + (e?.message || e));
        }
      }

      if (!fs.existsSync(tmpImage) && imageBuffer) {
        fs.writeFileSync(tmpImage, imageBuffer);
      }

      if (!fs.existsSync(tmpImage)) {
        throw new Error('No image available for CLI OCR');
      }

      try {
        execSync(`tesseract "${tmpImage}" "${tmpImage}.out" -l eng --oem 1 --psm 6`, { stdio: 'ignore' });
        const possible = [`${tmpImage}.out.txt`, `${tmpImage}.out`];
        for (const p of possible) {
          if (fs.existsSync(p)) {
            const txt = fs.readFileSync(p, 'utf8');
            return txt;
          }
        }
        try {
          const stdout = execSync(`tesseract "${tmpImage}" stdout -l eng --oem 1 --psm 6`, { encoding: 'utf8' });
          if (stdout && stdout.trim().length) return stdout;
        } catch (e) {
          this.logger.debug('tesseract stdout attempt failed: ' + (e?.message || e));
        }
      } catch (tErr) {
        this.logger.debug('tesseract CLI failed: ' + (tErr?.message || tErr));
        throw tErr;
      }

      return '';
    } finally {
      try { if (fs.existsSync(tmpImage)) fs.unlinkSync(tmpImage); } catch {}
      try { if (fs.existsSync(`${tmpImage}.out`)) fs.unlinkSync(`${tmpImage}.out`); } catch {}
      try { if (fs.existsSync(`${tmpImage}.out.txt`)) fs.unlinkSync(`${tmpImage}.out.txt`); } catch {}
      try { if (fs.existsSync(tmpPdf)) fs.unlinkSync(tmpPdf); } catch {}
    }
  }

  mapFields(text: string) {
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const title = this.findTitle(lines, text);
    const date = this.findDate(text, lines);
    const recipient = this.findRecipient(text, lines);
    const issuer = this.findIssuer(lines);
    const description = this.findDescription(lines, recipient, date, issuer);
    return { title, recipient, issuer, date, description };
  }

  private findTitle(lines: string[], text: string) {
    const orgNames = ['HackerRank', 'Coursera', 'Udacity', 'Edx', 'Udemy', 'LinkedIn', 'Google', 'IBM', 'Microsoft'];
    const topText = lines.slice(0, 8).join(' ').toLowerCase();
    for (const org of orgNames) {
      if (topText.includes(org.toLowerCase())) return org;
    }
    for (let i = 0; i < Math.min(8, lines.length); i++) {
      if (/certificate|diploma/i.test(lines[i])) return lines[i];
    }
    const candidates = lines.slice(0, 4);
    if (candidates.length) {
      let best = candidates[0];
      let bestScore = 0;
      for (const c of candidates) {
        const letters = (c.match(/[A-Za-z]/g) || []).length;
        const score = letters / Math.max(1, c.length);
        if (score > bestScore) { best = c; bestScore = score; }
      }
      return best;
    }
    return '';
  }

  private findDate(text: string, lines: string[]) {
    const dateRegexes = [
      /\d{1,2}\s[A-Za-z]{3},?\s\d{4}/i,
      /\d{1,2}\/\d{1,2}\/\d{2,4}/,
      /[A-Za-z]+\s\d{1,2},\s\d{4}/i,
    ];
    for (const r of dateRegexes) {
      const m = text.match(r);
      if (m) return m[0];
    }
    for (let i = Math.max(0, lines.length - 8); i < lines.length; i++) {
      for (const r of dateRegexes) {
        const m = lines[i].match(r);
        if (m) return m[0];
      }
    }
    return '';
  }

  private findRecipient(text: string, lines: string[]) {
    const phraseRegex = /this\s+is\s+to\s+certify\s+that/i;
    for (let i = 0; i < lines.length - 1; i++) {
      if (phraseRegex.test(lines[i])) {
        for (let j = i + 1; j < lines.length; j++) {
          const candidate = lines[j].replace(/[\|\)\(\u00A2"`]/g, ' ').trim();
          if (!candidate) continue;
          if (/^(Problem|Basic|Advanced|Intermediate|Certificate|Diploma)\s*/i.test(candidate)) continue;
          if (/^[A-Z][a-z]+\s+[A-Z]/.test(candidate) && candidate.length > 5) {
            return candidate;
          }
        }
      }
    }
    return '';
  }

  private findIssuer(lines: string[]) {
    const bottom = lines.slice(Math.max(0, lines.length - 6));
    const dateRegex = /\d{1,2}\s[A-Za-z]{3}|\d{1,2}\/\d{1,2}\/\d{2,4}/;
    for (let i = bottom.length - 1; i >= 0; i--) {
      let line = bottom[i].trim();
      if (!line || dateRegex.test(line)) continue;
      line = line.replace(/[\|\)\(\u00A2"`]/g, ' ').trim();
      if (/CTO|CEO|Founder|Director|Manager|HackerRank|Coursera|Date|iid/i.test(line)) {
        const nameMatch = line.match(/^([A-Z][a-z]+\s+[A-Z][a-z]+(?:\s+[A-Z])?)/);
        if (nameMatch) return nameMatch[1].trim();
      }
      if (/^[A-Z][a-z]+\s+[A-Z]/.test(line) && line.length < 50) {
        return line;
      }
    }
    return '';
  }

  private findDescription(lines: string[], recipient: string, date: string, issuer: string) {
    const joined = lines.join('\n');
    const descRegex = /(has\s+successfully\s+cleared[^\n]*(?:\n(?!.*\d{1,2}\s[A-Za-z]{3})[^\n]*)*)/i;
    const m = joined.match(descRegex);
    if (m) {
      let desc = m[1].replace(/[\|\)\(\u00A2\u201C\u201D\u2018\u2019\u2013\u2014&`]/g, ' ').trim();
      desc = desc.replace(/\s+/g, ' ');
      if (date) desc = desc.replace(new RegExp(date + '.*$', 'i'), '').trim();
      return desc;
    }
    return '';
  }

  find(regex: RegExp, text: string) {
    const m = text.match(regex);
    return m ? (m[1] || m[0]).trim() : '';
  }

  private cleanAndNormalize(text: string): string {
    let lines = text.split(/\r?\n/).map(line => line.replace(/[^A-Za-z0-9\s\.,\'\-\/]/g, ''));
    lines = lines
      .map(l => l.trim())
      .map(line => {
        line = line.replace(/^\d+\s*/, '');
        line = line.replace(/^[a-z]\s+/i, '');
        return line.trim();
      })
      .map(l => l.replace(/\s+/g, ' '))
      .filter(l => l.length > 0);

    const junkPatterns = [
      /^ID[\s:]+/i, /^Date/i,
      /^(CTO|CEO|Founder|Director|Manager|CFO)$/i,
      /^(HackerRank|Coursera|Udacity)$/i,
      /^(HackerRanki|HackerRanka|HackerRankm)$/i,
      /^Certificate$/i, /^Gertnimoaie/i,
      /^[a-z]{15,}$/i, /^[A-Z]{10,}$/,
      /^Vif/, /^O[a-z]{2,}$/,
      /\biid\b/i, /\sVif\b/,
      /^[a-z]{1,2}$/, /^[A-Z]{1,2}$/,
      /^fb\s/, /^fb$/, /^be$/,
      /^[a-z] [a-z]+/,
      /^Me\s+ol$/i, /^Le\s+Of$/i, /^c\s+this/i,
    ];

    lines = lines.filter(line => {
      for (const pattern of junkPatterns) {
        if (pattern.test(line)) return false;
      }
      if (!/[A-Za-z]{3,}/.test(line)) return false;
      return true;
    });

    lines = lines.filter(l => {
      if (l.length >= 4) return true;
      if (/^\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4}/.test(l)) return true;
      return false;
    });

    return lines.join('\n').replace(/  +/g, ' ').trim();
  }

  private looksLikeReadableEnglish(t: string): boolean {
    const ascii = t.replace(/[^\x00-\x7F]/g, '');
    const asciiRatio = ascii.length / Math.max(1, t.length);
    const alphaRatio = (t.match(/[A-Za-z]/g) || []).length / Math.max(1, t.length);
    const common = /(certificate|this|successfully|awarded|issued|date|name|course|completion|has)/i.test(t);
    return asciiRatio > 0.95 && alphaRatio > 0.2 && common;
  }

  private async rasterizePdfToPng(pdfBuffer: Buffer, tmpDir: string): Promise<Buffer> {
    const ts = Date.now();
    const tmpPdf = path.join(tmpDir, `r_${ts}.pdf`);
    const imgPrefix = path.join(tmpDir, `r_${ts}_page`);
    fs.writeFileSync(tmpPdf, pdfBuffer);
    try {
      execSync(`pdftoppm -r 300 -png "${tmpPdf}" "${imgPrefix}"`, { stdio: 'ignore' });
      const candidates = [`${imgPrefix}-1.png`, `${imgPrefix}.png`];
      for (const c of candidates) {
        if (fs.existsSync(c)) {
          const buf = fs.readFileSync(c);
          try { fs.unlinkSync(c); } catch {}
          return buf;
        }
      }
      throw new Error('pdftoppm produced no image');
    } finally {
      try { fs.unlinkSync(tmpPdf); } catch {}
    }
  }

  private async preprocessForOcr(buf: Buffer): Promise<Buffer> {
    return await sharp(buf)
      .resize({ width: 2000, withoutEnlargement: false })
      .grayscale()
      .normalize()
      .sharpen()
      .median(1)
      .png()
      .toBuffer();
  }

  private async runTesseractWithConfig(imageBuffer: Buffer, opts: { oem: number; psm: number; lang: string; dpi?: number }): Promise<{ text: string; confidence: number }> {
    if (typeof createWorker === 'function') {
      const w = createWorker();
      if (w && typeof w.load === 'function') {
        try {
          await w.load();
          await w.loadLanguage(opts.lang);
          await w.initialize(opts.lang);
          const params: any = {};
          if (opts.psm != null) params.tessedit_pageseg_mode = String(opts.psm);
          if (opts.oem != null) params.tessedit_ocr_engine_mode = String(opts.oem);
          if (opts.dpi != null) params.user_defined_dpi = String(opts.dpi);
          try { await w.setParameters(params); } catch {}
          const { data } = await w.recognize(imageBuffer);
          const words = (data as any)?.words || [];
          const confs = words.map((x: any) => x.confidence).filter((n: any) => typeof n === 'number');
          const avg = confs.length ? confs.reduce((a: number, b: number) => a + b, 0) / confs.length / 100 : 0;
          return { text: (data as any)?.text || '', confidence: avg };
        } finally {
          try { await (w as any).terminate(); } catch {}
        }
      }
    }
    const tesseractModule: any = require('tesseract.js');
    if (tesseractModule && typeof tesseractModule.recognize === 'function') {
      const r = await tesseractModule.recognize(imageBuffer, opts.lang);
      const words = r?.data?.words || [];
      const confs = words.map((x: any) => x.confidence).filter((n: any) => typeof n === 'number');
      const avg = confs.length ? confs.reduce((a: number, b: number) => a + b, 0) / confs.length / 100 : 0;
      return { text: r?.data?.text || r?.text || '', confidence: avg };
    }
    return { text: '', confidence: 0 };
  }

  private computeNoiseScore(t: string): number {
    const len = t.length;
    if (len === 0) return 1;
    const ascii = (t.match(/[\x00-\x7F]/g) || []).length / len;
    const alpha = (t.match(/[A-Za-z]/g) || []).length / len;
    const garbage = (t.match(/[_~^`|]/g) || []).length / len;
    const shortLines = (t.split(/\r?\n/).filter(l => l.trim().length < 3).length) / Math.max(1, t.split(/\r?\n/).length);
    const score = (1 - ascii) * 0.4 + (0.15 - Math.min(alpha, 0.15)) * 2 + garbage * 0.3 + shortLines * 0.2;
    return Math.max(0, Math.min(1, score));
  }
}