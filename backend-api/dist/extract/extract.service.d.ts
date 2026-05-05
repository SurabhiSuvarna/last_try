import { AiSummaryService } from '../ai/ai-summary.service';
export declare class ExtractService {
    private readonly aiSummaryService;
    private readonly logger;
    constructor(aiSummaryService: AiSummaryService);
    extractCertificate(file: Express.Multer.File, issuerEmail?: string): Promise<{
        success: boolean;
        metadata: any;
        method: "pdf_text" | "ocr_image" | "ocr_cli";
        confidence: number;
        confidenceLabel: string;
        rawFile: string;
        extractedText: string;
    }>;
    private runTesseract;
    private runTesseractCLI;
    mapFields(text: string): {
        title: string;
        recipient: string;
        issuer: string;
        date: string;
        description: string;
    };
    private findTitle;
    private findDate;
    private findRecipient;
    private findIssuer;
    private findDescription;
    find(regex: RegExp, text: string): string;
    private cleanAndNormalize;
    private looksLikeReadableEnglish;
    private rasterizePdfToPng;
    private preprocessForOcr;
    private runTesseractWithConfig;
    private computeNoiseScore;
}
