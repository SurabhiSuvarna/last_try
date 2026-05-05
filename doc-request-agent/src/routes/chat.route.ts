import { Router, Request, Response } from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { runDocRequestAgentChat, ChatMessage } from '../services/docRequestAgent.service';

const router = Router();
const upload = multer({ dest: 'uploads/' });
const sharp = require('sharp');
const { createWorker } = require('tesseract.js');

const SUPPORTED_EXTENSIONS = new Set([
    '.pdf', '.docx', '.xlsx', '.xls', '.csv', '.txt', '.png', '.jpg', '.jpeg', '.webp', '.tif', '.tiff',
]);

function normalizeExtractedText(text: string): string {
    return text
        .replace(/\r\n/g, '\n')
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

async function runTesseract(imageBuffer: Buffer): Promise<string> {
    try {
        if (typeof createWorker === 'function') {
            const maybeWorker = createWorker();
            if (maybeWorker && typeof maybeWorker.load === 'function') {
                const worker = maybeWorker;
                try {
                    await worker.load();
                    await worker.loadLanguage('eng');
                    await worker.initialize('eng');
                    const result = await worker.recognize(imageBuffer);
                    return normalizeExtractedText(result?.data?.text || '');
                } finally {
                    try { await worker.terminate(); } catch { /* ignore */ }
                }
            }

            if (maybeWorker && typeof maybeWorker.recognize === 'function') {
                const result = await maybeWorker.recognize(imageBuffer, 'eng');
                return normalizeExtractedText(result?.data?.text || result?.text || '');
            }
        }

        const tesseractModule: any = require('tesseract.js');
        if (tesseractModule && typeof tesseractModule.recognize === 'function') {
            const result = await tesseractModule.recognize(imageBuffer, 'eng');
            return normalizeExtractedText(result?.data?.text || result?.text || '');
        }
    } catch (err) {
        console.warn('[DocRequestAgent] OCR failed:', err);
    }

    return '';
}

async function ocrImageBuffer(buffer: Buffer): Promise<string> {
    const preprocessed = await sharp(buffer)
        .resize({ width: 2200, withoutEnlargement: false })
        .grayscale()
        .normalize()
        .sharpen()
        .png()
        .toBuffer();
    return runTesseract(preprocessed);
}

async function rasterizePdfBuffer(buffer: Buffer): Promise<Buffer | null> {
    try {
        return await sharp(buffer, { density: 300 }).png().toBuffer();
    } catch (err) {
        console.warn('[DocRequestAgent] PDF rasterization failed:', err);
        return null;
    }
}


async function extractTextFromFile(filePath: string, originalName: string): Promise<string> {
    const ext = path.extname(originalName).toLowerCase();
    const buffer = fs.readFileSync(filePath);

    if (ext === '.pdf') {
        const pdfParse = require('pdf-parse');
        try {
            const data = await pdfParse(buffer);
            const text = normalizeExtractedText((data.text?.trim() as string) ?? '');
            if (text.length >= 120) return text;
        } catch (err) {
            console.warn('[DocRequestAgent] pdf-parse failed:', err);
        }

        const rasterized = await rasterizePdfBuffer(buffer);
        if (rasterized) {
            const ocrText = await ocrImageBuffer(rasterized);
            if (ocrText) return ocrText;
        }

        return '';
    }

    if (ext === '.docx') {
        const mammoth = require('mammoth');
        const result = await mammoth.extractRawText({ path: filePath });
        return normalizeExtractedText((result.value?.trim() as string) ?? '');
    }

    if (ext === '.xlsx' || ext === '.xls') {
        const XLSX = require('xlsx');
        const workbook = XLSX.readFile(filePath);
        const lines: string[] = [];
        for (const sheetName of workbook.SheetNames) {
            lines.push(`--- Sheet: ${sheetName} ---`);
            const csv: string = XLSX.utils.sheet_to_csv(workbook.Sheets[sheetName]);
            lines.push(csv.trim());
        }
        return normalizeExtractedText(lines.join('\n'));
    }

    if (ext === '.csv') {
        return normalizeExtractedText(buffer.toString('utf-8'));
    }

    if (ext === '.txt') {
        return normalizeExtractedText(buffer.toString('utf-8'));
    }

    if (['.png', '.jpg', '.jpeg', '.webp', '.tif', '.tiff'].includes(ext)) {
        return ocrImageBuffer(buffer);
    }

    throw new Error(`Unsupported file type: ${ext}`);
}

// ─── Routes ───────────────────────────────────────────────────────────────────

// POST /chat — main agent conversation endpoint
// Body: { messages: ChatMessage[], orgToken: string, appUrl?: string }
router.post('/', async (req: Request, res: Response) => {
    try {
        const { messages, orgToken, appUrl } = req.body as {
            messages: ChatMessage[];
            orgToken: string;
            appUrl?: string;
        };
        if (!messages || !Array.isArray(messages)) {
            return res.status(400).json({ error: 'messages array is required' });
        }
        const result = await runDocRequestAgentChat(messages, orgToken ?? '', appUrl);
        return res.json(result);
    } catch (err: any) {
        console.error('[DocRequestAgent] /chat error:', err);
        return res.status(500).json({ error: err.message ?? 'Internal agent error' });
    }
});

// POST /upload-file — accepts PDF, DOCX, XLSX, CSV, TXT; extracts text
async function handleFileUpload(req: Request, res: Response) {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
    }

    const ext = path.extname(req.file.originalname).toLowerCase();
    if (!SUPPORTED_EXTENSIONS.has(ext)) {
        try { fs.unlinkSync(req.file.path); } catch { /* ignore */ }
        return res.status(400).json({
            error: `Unsupported file type: ${ext}. Supported: ${[...SUPPORTED_EXTENSIONS].join(', ')}`,
        });
    }

    try {
        const extractedText = await extractTextFromFile(req.file.path, req.file.originalname);
        fs.unlinkSync(req.file.path); // Clean up temp file

        if (!extractedText) {
            return res.status(422).json({ error: 'Could not extract text from the uploaded file' });
        }

        return res.json({ text: extractedText });
    } catch (err: any) {
        console.error('[DocRequestAgent] File parse error:', err);
        if (req.file?.path) {
            try { fs.unlinkSync(req.file.path); } catch { /* ignore */ }
        }
        return res.status(500).json({ error: 'Failed to parse file: ' + (err.message ?? 'unknown') });
    }
}

router.post('/upload-file', upload.single('file'), handleFileUpload);
// Backward-compatible alias
router.post('/upload-pdf', upload.single('file'), handleFileUpload);

export default router;
