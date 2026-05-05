import { ExtractService } from './extract.service';
export declare class ExtractController {
    private readonly extractService;
    constructor(extractService: ExtractService);
    extract(file: Express.Multer.File, req: any): Promise<{
        extracted: {
            title: string;
            recipient: string;
            issuer: string;
            date: string;
            description: string;
        };
        success: boolean;
        metadata: any;
        method: "pdf_text" | "ocr_image" | "ocr_cli";
        confidence: number;
        confidenceLabel: string;
        rawFile: string;
        extractedText: string;
    }>;
    uploadFile(file: Express.Multer.File): Promise<{
        text: string;
    }>;
}
