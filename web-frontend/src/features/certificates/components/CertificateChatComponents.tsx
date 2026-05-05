import { useEffect, useRef, useState } from "react";
import { Bot, Send, User, AlertTriangle, CheckCircle2, Loader2, ChevronRight } from "lucide-react";
import type { DynamicCertificateSchema } from "../services/certAgentApi";

// ─── Schema Preview Panel ────────────────────────────────────────────────────

interface SchemaPreviewProps {
    schema: DynamicCertificateSchema | null;
    onPublish: (schema: DynamicCertificateSchema) => void;
    publishing: boolean;
    phase: string;
}

export function CertificateSchemaPreview({ schema, onPublish, publishing, phase }: SchemaPreviewProps) {
    if (!schema) {
        return (
            <div className="flex flex-col items-center justify-center h-full text-center p-8 gap-4">
                <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
                    <Bot className="h-8 w-8 text-primary" />
                </div>
                <div>
                    <p className="text-base font-semibold text-foreground">Schema will appear here</p>
                    <p className="text-sm text-muted-foreground mt-1">
                        Chat with the agent to design your certificate. The live schema preview will populate as you answer questions.
                    </p>
                </div>
            </div>
        );
    }

    const hasFieldValue = (value: string | number | boolean | null | undefined) => {
        if (value === null || value === undefined) return false;
        if (typeof value === "string") return value.trim().length > 0;
        return true;
    };

    const mandatoryFields = schema.fields.filter((f) => f.required);
    const optionalFields = schema.fields.filter((f) => !f.required);
    const fallbackMissingRequired = mandatoryFields
        .filter((field) => !hasFieldValue(field.value))
        .map((field) => ({
            key: field.key,
            label: field.label,
            type: field.type,
            reason: "No value for this required field has been detected yet.",
            prompt: `Please provide ${field.label}.`,
            suggested_value: field.suggested_value,
        }));
    const missingRequiredFields = schema.intelligence?.missing_required_fields ?? fallbackMissingRequired;
    const suggestionInsights = schema.intelligence?.suggestions
        ?? schema.fields
            .filter((field) => !hasFieldValue(field.value) && field.suggested_value !== undefined)
            .map((field) => ({
                key: field.key,
                label: field.label,
                suggested_value: field.suggested_value as string | number | boolean,
                reason: "Inferred from information you already provided.",
            }));
    const hasWarnings = schema.warnings.length > 0 ||
        schema.content_intelligence.ambiguity_flags.length > 0 ||
        schema.content_intelligence.weak_claim_flags.length > 0;

    const allWarnings = [
        ...schema.warnings,
        ...schema.content_intelligence.ambiguity_flags,
        ...schema.content_intelligence.weak_claim_flags,
        ...schema.fields.filter((f) => f.warning).map((f) => `[${f.label}] ${f.warning}`),
    ];

    return (
        <div className="flex flex-col h-full overflow-y-auto p-4 gap-4">
            {/* Header */}
            <div className="space-y-1">
                <div className="flex items-center gap-2">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full uppercase tracking-wide ${phase === "confirm" || phase === "done"
                            ? "bg-green-500/15 text-green-500"
                            : "bg-primary/15 text-primary"
                        }`}>
                        {phase}
                    </span>
                    <span className="text-xs text-muted-foreground">{schema.confidence}% ready</span>
                </div>
                <h2 className="text-lg font-bold text-foreground leading-snug">{schema.title}</h2>
                <p className="text-sm text-muted-foreground">{schema.use_case}</p>
            </div>

            {/* Confidence bar */}
            <div className="space-y-1">
                <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                    <div
                        className={`h-full rounded-full transition-all duration-500 ${schema.confidence >= 80 ? "bg-green-500" : schema.confidence >= 50 ? "bg-yellow-500" : "bg-primary"
                            }`}
                        style={{ width: `${schema.confidence}%` }}
                    />
                </div>
            </div>

            {/* Completion snapshot */}
            {schema.intelligence?.completion && (
                <div className="rounded-lg border border-border bg-muted/20 p-3">
                    <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Completion</p>
                    <p className="text-sm font-semibold text-foreground mt-0.5">
                        {schema.intelligence.completion.required_filled}/{schema.intelligence.completion.required_total} required fields filled
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                        {schema.intelligence.completion.percent}% complete
                    </p>
                </div>
            )}

            {/* Layout & validity metadata */}
            <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-muted/30 rounded-lg p-2 space-y-0.5">
                    <p className="text-muted-foreground uppercase tracking-wide font-medium">Layout</p>
                    <p className="font-semibold capitalize">{schema.layout.style} · {schema.layout.orientation}</p>
                </div>
                <div className="bg-muted/30 rounded-lg p-2 space-y-0.5">
                    <p className="text-muted-foreground uppercase tracking-wide font-medium">Validity</p>
                    <p className="font-semibold capitalize">{schema.validity.mode.replace(/_/g, " ")}</p>
                </div>
            </div>

            {/* Issuer claim */}
            {schema.content_intelligence.suggested_issuer_claim && (
                <div className="bg-muted/20 border border-border rounded-lg p-3">
                    <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium mb-1">Issuer Claim</p>
                    <p className="text-sm text-foreground">{schema.content_intelligence.suggested_issuer_claim}</p>
                </div>
            )}

            {/* Missing required fields */}
            {missingRequiredFields.length > 0 && (
                <div className="rounded-lg border border-rose-500/35 bg-rose-500/5 p-3 space-y-2">
                    <p className="text-xs font-semibold text-rose-400 uppercase tracking-wide flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Missing Information ({missingRequiredFields.length})
                    </p>
                    {missingRequiredFields.map((missing) => (
                        <div key={missing.key} className="rounded-md border border-rose-500/20 bg-background/40 p-2">
                            <p className="text-sm font-medium text-foreground">{missing.label}</p>
                            <p className="text-xs text-rose-300 mt-0.5">{missing.reason}</p>
                            {missing.suggested_value !== undefined && (
                                <p className="text-xs text-primary mt-1">
                                    Suggested value: {String(missing.suggested_value)}
                                </p>
                            )}
                            <p className="text-xs text-muted-foreground mt-1">{missing.prompt}</p>
                        </div>
                    ))}
                </div>
            )}

            {/* Suggestions from provided info */}
            {suggestionInsights.length > 0 && (
                <div className="rounded-lg border border-blue-500/30 bg-blue-500/5 p-3 space-y-2">
                    <p className="text-xs font-semibold text-blue-400 uppercase tracking-wide">
                        Smart Suggestions
                    </p>
                    {suggestionInsights.map((suggestion) => (
                        <div key={`${suggestion.key}-${String(suggestion.suggested_value)}`} className="rounded-md border border-blue-500/20 bg-background/40 p-2">
                            <p className="text-xs text-muted-foreground">{suggestion.label}</p>
                            <p className="text-sm text-foreground font-medium mt-0.5">{String(suggestion.suggested_value)}</p>
                            <p className="text-xs text-blue-300 mt-1">{suggestion.reason}</p>
                        </div>
                    ))}
                    {schema.intelligence?.next_question && (
                        <p className="text-xs text-muted-foreground mt-1">
                            Next: {schema.intelligence.next_question}
                        </p>
                    )}
                </div>
            )}

            {/* Mandatory fields */}
            {mandatoryFields.length > 0 && (
                <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-foreground uppercase tracking-wide">Required Fields</p>
                    {mandatoryFields.map((field) => {
                        const hasValue = hasFieldValue(field.value);
                        return (
                            <div
                                key={field.key}
                                className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${field.warning ? "border-yellow-500/40 bg-yellow-500/5" : "border-border bg-muted/10"
                                    }`}
                            >
                                <div className="flex-1 min-w-0">
                                    <span className="font-medium text-foreground">{field.label}</span>
                                    <span className="ml-2 text-xs text-muted-foreground capitalize">({field.type})</span>
                                    {field.description && (
                                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{field.description}</p>
                                    )}
                                    {hasValue && (
                                        <p className="text-xs text-primary mt-1">Value: {String(field.value)}</p>
                                    )}
                                    {!hasValue && field.suggested_value !== undefined && (
                                        <p className="text-xs text-blue-400 mt-1">Suggested: {String(field.suggested_value)}</p>
                                    )}
                                    {!hasValue && field.suggested_value === undefined && (
                                        <p className="text-xs text-rose-300 mt-1">Missing value</p>
                                    )}
                                    {field.warning && (
                                        <p className="text-xs text-yellow-500 mt-0.5 flex items-center gap-1">
                                            <AlertTriangle className="h-3 w-3 shrink-0" />
                                            {field.warning}
                                        </p>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Optional fields */}
            {optionalFields.length > 0 && (
                <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Optional Fields</p>
                    {optionalFields.map((field) => {
                        const hasValue = hasFieldValue(field.value);
                        return (
                            <div key={field.key} className="rounded-lg border border-dashed border-border px-3 py-2 text-sm">
                                <div className="flex items-center gap-2">
                                    <span className="font-medium text-muted-foreground">{field.label}</span>
                                    <span className="text-xs text-muted-foreground/60 capitalize">({field.type})</span>
                                </div>
                                {hasValue ? (
                                    <p className="text-xs text-primary mt-1">Value: {String(field.value)}</p>
                                ) : field.suggested_value !== undefined ? (
                                    <p className="text-xs text-blue-400 mt-1">Suggested: {String(field.suggested_value)}</p>
                                ) : null}
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Warnings */}
            {hasWarnings && (
                <div className="rounded-lg border border-yellow-500/30 bg-yellow-500/5 p-3 space-y-1.5">
                    <p className="text-xs font-semibold text-yellow-500 uppercase tracking-wide flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5" /> Content Warnings
                    </p>
                    {allWarnings.map((w, i) => (
                        <p key={i} className="text-xs text-yellow-400 leading-relaxed">{w}</p>
                    ))}
                </div>
            )}

            {/* Publish button */}
            {(phase === "confirm" || phase === "done") && schema.confidence >= 70 && (
                <button
                    onClick={() => onPublish(schema)}
                    disabled={publishing}
                    className="mt-auto w-full flex items-center justify-center gap-2 rounded-xl bg-primary text-primary-foreground font-semibold py-3 px-4 transition-all hover:bg-primary/90 active:scale-95 disabled:opacity-60"
                >
                    {publishing ? (
                        <><Loader2 className="h-4 w-4 animate-spin" /> Publishing...</>
                    ) : (
                        <><CheckCircle2 className="h-4 w-4" /> Publish Certificate<ChevronRight className="h-4 w-4" /></>
                    )}
                </button>
            )}
        </div>
    );
}

// ─── Chat Bubble ─────────────────────────────────────────────────────────────

interface BubbleProps {
    role: "user" | "assistant";
    content: string;
}

export function ChatBubble({ role, content }: BubbleProps) {
    const isUser = role === "user";
    return (
        <div className={`flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
            <div className={`h-8 w-8 shrink-0 rounded-full flex items-center justify-center text-xs font-bold ${isUser ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground border border-border"
                }`}>
                {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
            </div>
            <div className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${isUser
                    ? "bg-primary text-primary-foreground rounded-tr-sm"
                    : "bg-muted/40 border border-border text-foreground rounded-tl-sm"
                }`}>
                {content}
            </div>
        </div>
    );
}
