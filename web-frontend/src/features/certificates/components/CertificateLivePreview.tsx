import { Eye } from "lucide-react";
import { svgFromData, type CertSvgData } from "../utils/certificateSvg";
import type { DynamicCertificateSchema } from "../services/certAgentApi";
import { deriveCertificatePreviewData } from "../utils/schemaPreviewData";

interface Props {
    /** Fields from the static form */
    formData?: CertSvgData;
    /** Live schema from the AI agent */
    agentSchema?: DynamicCertificateSchema | null;
}

/** Make the SVG element scale to fill its container by removing fixed pixel dimensions.
 *  The viewBox is kept so the content draws correctly at any size. */
function makeResponsiveSvg(svgString: string): string {
    return svgString
        .replace(/width='1200'/g, "width='100%'")
        .replace(/height='800'/g, "height='100%'");
}

export function CertificateLivePreview({ formData, agentSchema }: Props) {
    const fromSchema = agentSchema
        ? deriveCertificatePreviewData({ schema: agentSchema })
        : {};
    const svgData: CertSvgData = {
        ...(formData ?? {}),
        ...fromSchema,
        signature: formData?.signature,
    };

    const hasContent = svgData.title || svgData.recipient || svgData.description;

    const svg = makeResponsiveSvg(svgFromData(svgData, true));
    const placeholder = makeResponsiveSvg(
        svgFromData({ title: "Certificate Title", recipient: "Recipient Name" }, false),
    );

    return (
        <div className="flex flex-col h-full">
            {/* Header */}
            <div className="flex items-center gap-2 px-4 py-3 border-b border-border shrink-0">
                <Eye className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium text-foreground">Live Preview</span>
                {agentSchema && (
                    <span className="ml-auto text-xs text-muted-foreground">
                        {agentSchema.confidence}% ready
                    </span>
                )}
            </div>

            {/* Scrollable preview body */}
            <div className="flex-1 overflow-y-auto bg-[#0a0d14] p-4">
                {/* Aspect-ratio wrapper: 1200/800 = 1.5 → height is 66.67% of width */}
                <div className="relative w-full rounded-lg overflow-hidden border border-slate-700 shadow-2xl" style={{ paddingBottom: "66.67%" }}>
                    <div
                        className={`absolute inset-0 w-full h-full transition-opacity duration-300 ${hasContent ? "opacity-100" : "opacity-30"}`}
                        // eslint-disable-next-line react/no-danger
                        dangerouslySetInnerHTML={{ __html: hasContent ? svg : placeholder }}
                    />
                </div>

                <p className="text-xs text-center text-slate-500 mt-3">
                    {hasContent
                        ? "Preview updates live as you fill in the form"
                        : "Start filling in details to see a live preview"}
                </p>
            </div>
        </div>
    );
}
