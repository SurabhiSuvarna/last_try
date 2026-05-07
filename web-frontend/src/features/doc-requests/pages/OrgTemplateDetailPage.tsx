// import { useEffect, useState } from 'react';
// import { useParams, Link } from 'react-router-dom';
// import {
//     ArrowLeft,
//     CheckCircle,
//     Clock,
//     AlertCircle,
//     Users,
//     FileText,
//     Loader2,
//     ChevronDown,
//     ChevronRight,
// } from 'lucide-react';
// import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
// import { Badge } from '@/components/ui/badge';
// import { Button } from '@/components/ui/button';
// import { Skeleton } from '@/components/ui/skeleton';
// import { docRequestApi, TemplateDetail, TemplateDetailInvite } from '@/services/docRequest.api';
// import type { ListingCandidateIntelligence } from '@/services/docRequest.api';

// function statusBadge(status: TemplateDetailInvite['status']) {
//     if (status === 'FULFILLED')
//         return <Badge className="bg-green-500/15 text-green-600 text-xs"><CheckCircle className="mr-1 h-3 w-3" />Fulfilled</Badge>;
//     if (status === 'PARTIALLY_FULFILLED')
//         return <Badge className="bg-yellow-500/15 text-yellow-600 text-xs"><AlertCircle className="mr-1 h-3 w-3" />Partial</Badge>;
//     return <Badge className="bg-primary/10 text-primary text-xs"><Clock className="mr-1 h-3 w-3" />Pending</Badge>;
// }

// function resultTone(status: ListingCandidateIntelligence['verification_report']['overall_status']) {
//     if (status === 'FULFILLED') return 'text-green-600';
//     if (status === 'PARTIALLY_FULFILLED' || status === 'NEEDS_REVIEW') return 'text-yellow-600';
//     return 'text-red-600';
// }

// function InviteRow({ templateId, invite }: { templateId: string; invite: TemplateDetailInvite }) {
//     const [expanded, setExpanded] = useState(false);
//     const [analyzing, setAnalyzing] = useState(false);
//     const [analysis, setAnalysis] = useState<ListingCandidateIntelligence | null>(invite.intelligence_report);
//     const [analysisError, setAnalysisError] = useState<string | null>(
//         invite.intelligence_status === 'FAILED' ? invite.intelligence_error : null,
//     );
//     const submittedCount = invite.items.filter((i) => i.submitted).length;
//     const intelligenceRunning = analyzing || invite.intelligence_status === 'RUNNING';

//     useEffect(() => {
//         setAnalysis(invite.intelligence_report);
//         setAnalysisError(invite.intelligence_status === 'FAILED' ? invite.intelligence_error : null);
//     }, [invite.intelligence_error, invite.intelligence_report, invite.intelligence_status]);

//     async function runIntelligence(event: React.MouseEvent) {
//         event.stopPropagation();
//         setAnalyzing(true);
//         setAnalysisError(null);
//         try {
//             const result = await docRequestApi.analyzeInviteIntelligence(templateId, invite.invite_id);
//             setAnalysis(result);
//             setExpanded(true);
//         } catch (error: unknown) {
//             setAnalysisError(error instanceof Error ? error.message : 'Could not run analysis');
//         } finally {
//             setAnalyzing(false);
//         }
//     }

//     return (
//         <div className="overflow-hidden rounded-lg border border-border">
//             {/* Row header */}
//             <button
//                 onClick={() => setExpanded(!expanded)}
//                 className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/30 transition-colors"
//             >
//                 <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
//                     {invite.email.charAt(0).toUpperCase()}
//                 </div>
//                 <div className="flex-1 min-w-0">
//                     <p className="text-sm font-medium truncate">{invite.email}</p>
//                     <p className="text-xs text-muted-foreground">
//                         {submittedCount} / {invite.items.length} docs submitted
//                     </p>
//                 </div>
//                 {submittedCount > 0 && (
//                     <Button
//                         size="sm"
//                         variant="outline"
//                         className="h-7 shrink-0 rounded-lg text-xs"
//                         onClick={runIntelligence}
//                         disabled={intelligenceRunning}
//                     >
//                         {intelligenceRunning ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <AlertCircle className="mr-1 h-3.5 w-3.5" />}
//                         {intelligenceRunning ? 'Analyzing' : analysis ? 'Refresh' : 'Analyze'}
//                     </Button>
//                 )}
//                 {invite.intelligence_status === 'READY' && (
//                     <Badge variant="outline" className="hidden shrink-0 text-xs text-green-600 sm:inline-flex">
//                         Intelligence ready
//                     </Badge>
//                 )}
//                 {invite.intelligence_status === 'FAILED' && (
//                     <Badge variant="outline" className="hidden shrink-0 text-xs text-red-600 sm:inline-flex">
//                         Intelligence failed
//                     </Badge>
//                 )}
//                 {statusBadge(invite.status)}
//                 {expanded
//                     ? <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
//                     : <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
//             </button>

//             {/* Per-item submissions (expanded) */}
//             {expanded && (
//                 <div className="border-t border-border bg-muted/20 px-4 py-3 space-y-2">
//                     {analysis && (
//                         <div className="mb-3 rounded-lg border border-border bg-background px-3 py-2.5">
//                             <div className="flex flex-wrap items-center gap-2">
//                                 <Badge variant="outline" className={resultTone(analysis.verification_report.overall_status)}>
//                                     {analysis.verification_report.overall_status.replace(/_/g, ' ')}
//                                 </Badge>
//                                 <span className="text-xs text-muted-foreground">
//                                     {analysis.verification_report.documents_analyzed} document{analysis.verification_report.documents_analyzed !== 1 ? 's' : ''} analyzed
//                                 </span>
//                                 <Badge variant="outline" className="ml-auto text-[10px]">
//                                     OSINT {analysis.osint.status.toLowerCase()}
//                                     {analysis.osint.mode ? ` · ${analysis.osint.mode.replace('_', ' ')}` : ''}
//                                 </Badge>
//                             </div>
//                             <p className="mt-2 text-xs text-muted-foreground">{analysis.verification_report.summary}</p>
//                             {analysis.osint.reason && (
//                                 <p className="mt-1 text-xs text-muted-foreground">OSINT: {analysis.osint.reason}</p>
//                             )}
//                             {invite.intelligence_generated_at && (
//                                 <p className="mt-1 text-[11px] text-muted-foreground">
//                                     Generated {new Date(invite.intelligence_generated_at).toLocaleString()}
//                                 </p>
//                             )}
//                         </div>
//                     )}
//                     {!analysis && invite.intelligence_status === 'RUNNING' && (
//                         <div className="mb-3 flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs text-primary">
//                             <Loader2 className="h-3.5 w-3.5 animate-spin" />
//                             Intelligence is running against the submitted documents.
//                         </div>
//                     )}
//                     {analysisError && (
//                         <div className="mb-3 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
//                             {analysisError}
//                         </div>
//                     )}
//                     {invite.items.map((item) => (
//                         <div key={item.item_id} className="flex items-start gap-3">
//                             {item.submitted
//                                 ? <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-green-500" />
//                                 : <div className="mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 border-muted-foreground/40" />}
//                             <div className="flex-1 min-w-0 pr-4">
//                                 <p className="text-sm font-medium">{item.doc_type}</p>
//                                 {item.submitted && (
//                                     <div className="flex items-center gap-3 mt-0.5">
//                                         <p className="text-xs text-muted-foreground truncate">
//                                             {item.asset_id
//                                                 ? `Shared from vault · asset ${item.asset_id.slice(0, 8)}…`
//                                                 : item.upload_note
//                                                     ? `Note: "${item.upload_note.slice(0, 80)}${item.upload_note.length > 80 ? '…' : ''}"`
//                                                     : 'Submitted'}
//                                         </p>
//                                         {item.asset_id && (
//                                             <Link
//                                                 to={`/document/${item.asset_id}`}
//                                                 target="_blank"
//                                                 className="shrink-0 text-[11px] font-medium text-blue-500 hover:text-blue-400 hover:underline"
//                                             >
//                                                 View Document &#x2197;
//                                             </Link>
//                                         )}
//                                     </div>
//                                 )}
//                             </div>
//                             <div className="flex items-center justify-end mr-7">
//                                 {item.submitted
//                                     ? <Badge className="bg-green-500/10 text-green-600 border-green-500/30 text-[10px] w-14 justify-center">Done</Badge>
//                                     : <Badge variant="outline" className="text-[10px] text-muted-foreground w-14 justify-center">Pending</Badge>}
//                             </div>
//                         </div>
//                     ))}
//                 </div>
//             )}
//         </div>
//     );
// }

// export default function OrgTemplateDetailPage() {
//     const { templateId } = useParams<{ templateId: string }>();
//     const [data, setData] = useState<TemplateDetail | null>(null);
//     const [loading, setLoading] = useState(true);
//     const [error, setError] = useState<string | null>(null);

//     useEffect(() => {
//         if (!templateId) return;
//         let active = true;

//         docRequestApi
//             .getTemplateDetail(templateId)
//             .then((result) => {
//                 if (!active) return;
//                 setData(result);
//                 setError(null);
//             })
//             .catch((e) => {
//                 if (active) setError(e.message);
//             })
//             .finally(() => {
//                 if (active) setLoading(false);
//             });

//         return () => {
//             active = false;
//         };
//     }, [templateId]);

//     useEffect(() => {
//         if (!templateId || !data?.invites.some((invite) => invite.intelligence_status === 'RUNNING')) return;

//         const interval = window.setInterval(() => {
//             docRequestApi
//                 .getTemplateDetail(templateId)
//                 .then((result) => {
//                     setData(result);
//                     setError(null);
//                 })
//                 .catch((e) => setError(e.message));
//         }, 5000);

//         return () => window.clearInterval(interval);
//     }, [data, templateId]);

//     if (loading) {
//         return (
//             <div className="space-y-4">
//                 <Skeleton className="h-8 w-64" />
//                 <Skeleton className="h-32 w-full" />
//                 <Skeleton className="h-24 w-full" />
//             </div>
//         );
//     }

//     if (error || !data) {
//         return <p className="text-sm text-destructive">{error ?? 'Failed to load'}</p>;
//     }

//     const fulfilled = data.invites.filter((i) => i.status === 'FULFILLED').length;
//     const partial = data.invites.filter((i) => i.status === 'PARTIALLY_FULFILLED').length;
//     const pending = data.invites.filter((i) => i.status === 'PENDING').length;

//     return (
//         <div className="space-y-6">
//             {/* Back link + title */}
//             <div>
//                 <Button variant="ghost" size="sm" className="mb-3 -ml-2 text-muted-foreground" asChild>
//                     <Link to="/org/doc-requests">
//                         <ArrowLeft className="mr-1.5 h-4 w-4" /> All Requests
//                     </Link>
//                 </Button>
//                 <h1 className="text-2xl font-semibold">{data.template_name}</h1>
//                 <p className="mt-1 text-sm text-muted-foreground">
//                     Created {new Date(data.created_at).toLocaleDateString()}
//                 </p>
//             </div>

//             {/* Stats */}
//             <div className="grid grid-cols-3 gap-3">
//                 {[
//                     { label: 'Pending', value: pending, icon: Clock, color: 'text-primary' },
//                     { label: 'Partial', value: partial, icon: AlertCircle, color: 'text-yellow-600' },
//                     { label: 'Fulfilled', value: fulfilled, icon: CheckCircle, color: 'text-green-600' },
//                 ].map(({ label, value, icon: Icon, color }) => (
//                     <Card key={label} className="text-center">
//                         <CardContent className="py-4">
//                             <Icon className={`mx-auto mb-1 h-5 w-5 ${color}`} />
//                             <p className="text-2xl font-bold">{value}</p>
//                             <p className="text-xs text-muted-foreground">{label}</p>
//                         </CardContent>
//                     </Card>
//                 ))}
//             </div>

//             {/* Required docs */}
//             <Card>
//                 <CardHeader className="pb-3">
//                     <CardTitle className="flex items-center gap-2 text-base">
//                         <FileText className="h-4 w-4 text-primary" /> Required Documents
//                     </CardTitle>
//                 </CardHeader>
//                 <CardContent className="flex flex-wrap gap-1.5">
//                     {data.required_docs.map((d) => (
//                         <Badge key={d.item_id} variant="secondary" className="text-xs">{d.doc_type}</Badge>
//                     ))}
//                 </CardContent>
//             </Card>

//             {/* Invite list */}
//             <div>
//                 <div className="mb-3 flex items-center gap-2">
//                     <Users className="h-4 w-4 text-muted-foreground" />
//                     <h2 className="text-base font-semibold">Invited Users ({data.invites.length})</h2>
//                 </div>

//                 {data.invites.length === 0 && (
//                     <p className="text-sm text-muted-foreground">No users invited yet.</p>
//                 )}

//                 <div className="space-y-2">
//                     {data.invites.map((inv) => (
//                         <InviteRow key={inv.invite_id} templateId={data.template_id} invite={inv} />
//                     ))}
//                 </div>
//             </div>
//         </div>
//     );
// }
import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
    ArrowLeft,
    CheckCircle,
    Clock,
    AlertCircle,
    Users,
    FileText,
    Loader2,
    ChevronDown,
    ChevronRight,
    Sparkles,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { docRequestApi, TemplateDetail, TemplateDetailInvite } from '@/services/docRequest.api';
import type { ListingCandidateIntelligence } from '@/services/docRequest.api';

function statusBadge(status: TemplateDetailInvite['status']) {
    if (status === 'FULFILLED')
        return <Badge className="bg-green-500/15 text-green-600 text-xs"><CheckCircle className="mr-1 h-3 w-3" />Fulfilled</Badge>;
    if (status === 'PARTIALLY_FULFILLED')
        return <Badge className="bg-yellow-500/15 text-yellow-600 text-xs"><AlertCircle className="mr-1 h-3 w-3" />Partial</Badge>;
    return <Badge className="bg-primary/10 text-primary text-xs"><Clock className="mr-1 h-3 w-3" />Pending</Badge>;
}

function resultTone(status: ListingCandidateIntelligence['verification_report']['overall_status']) {
    if (status === 'FULFILLED') return 'text-green-600';
    if (status === 'PARTIALLY_FULFILLED' || status === 'NEEDS_REVIEW') return 'text-yellow-600';
    return 'text-red-600';
}

function InviteRow({ templateId, invite }: { templateId: string; invite: TemplateDetailInvite }) {
    const [expanded, setExpanded] = useState(false);
    const [analyzing, setAnalyzing] = useState(false);
    const [analysis, setAnalysis] = useState<ListingCandidateIntelligence | null>(invite.intelligence_report);
    const [analysisError, setAnalysisError] = useState<string | null>(
        invite.intelligence_status === 'FAILED' ? invite.intelligence_error : null,
    );
    const submittedCount = invite.items.filter((i) => i.submitted).length;
    const intelligenceRunning = analyzing || invite.intelligence_status === 'RUNNING';

    useEffect(() => {
        setAnalysis(invite.intelligence_report);
        setAnalysisError(invite.intelligence_status === 'FAILED' ? invite.intelligence_error : null);
    }, [invite.intelligence_error, invite.intelligence_report, invite.intelligence_status]);

    async function runIntelligence(event: React.MouseEvent) {
        event.stopPropagation();
        setAnalyzing(true);
        setAnalysisError(null);
        try {
            const result = await docRequestApi.analyzeInviteIntelligence(templateId, invite.invite_id);
            setAnalysis(result);
            setExpanded(true);
        } catch (error: unknown) {
            setAnalysisError(error instanceof Error ? error.message : 'Could not run analysis');
        } finally {
            setAnalyzing(false);
        }
    }

    return (
        <div className="overflow-hidden rounded-lg border border-border">
            {/* Row header */}
            <button
                onClick={() => setExpanded(!expanded)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/30 transition-colors"
            >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                    {invite.email.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{invite.email}</p>
                    <p className="text-xs text-muted-foreground">
                        {submittedCount} / {invite.items.length} docs submitted
                    </p>
                </div>
                {submittedCount > 0 && (
                    <Button
                        size="sm"
                        variant="outline"
                        className="h-7 shrink-0 rounded-lg text-xs"
                        onClick={runIntelligence}
                        disabled={intelligenceRunning}
                    >
                        {intelligenceRunning ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <AlertCircle className="mr-1 h-3.5 w-3.5" />}
                        {intelligenceRunning ? 'Analyzing' : analysis ? 'Refresh' : 'Analyze'}
                    </Button>
                )}
                {invite.intelligence_status === 'READY' && (
                    <Badge variant="outline" className="hidden shrink-0 text-xs text-green-600 sm:inline-flex">
                        Intelligence ready
                    </Badge>
                )}
                {invite.intelligence_status === 'FAILED' && (
                    <Badge variant="outline" className="hidden shrink-0 text-xs text-red-600 sm:inline-flex">
                        Intelligence failed
                    </Badge>
                )}
                {statusBadge(invite.status)}
                {expanded
                    ? <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                    : <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
            </button>

            {/* Per-item submissions (expanded) */}
            {expanded && (
                <div className="border-t border-border bg-muted/20 px-4 py-3 space-y-2">
                    {analysis && (
                        <div className="mb-3 rounded-lg border border-border bg-background px-3 py-2.5">
                            <div className="flex flex-wrap items-center gap-2">
                                <Badge variant="outline" className={resultTone(analysis.verification_report.overall_status)}>
                                    {analysis.verification_report.overall_status.replace(/_/g, ' ')}
                                </Badge>
                                <span className="text-xs text-muted-foreground">
                                    {analysis.verification_report.documents_analyzed} document{analysis.verification_report.documents_analyzed !== 1 ? 's' : ''} analyzed
                                </span>
                                <Badge variant="outline" className="ml-auto text-[10px]">
                                    OSINT {analysis.osint.status.toLowerCase()}
                                    {analysis.osint.mode ? ` · ${analysis.osint.mode.replace('_', ' ')}` : ''}
                                </Badge>
                            </div>
                            <p className="mt-2 text-xs text-muted-foreground">{analysis.verification_report.summary}</p>
                            {analysis.osint.reason && (
                                <p className="mt-1 text-xs text-muted-foreground">OSINT: {analysis.osint.reason}</p>
                            )}
                            {analysis.ai_document_request && analysis.ai_document_request.status !== 'NONE' && (
                                <div className="mt-2 rounded-md border border-yellow-500/30 bg-yellow-500/5 px-2.5 py-2">
                                    <div className="flex items-center gap-2 text-xs font-medium text-yellow-700 dark:text-yellow-400">
                                        <Sparkles className="h-3.5 w-3.5" />
                                        AI follow-up documents {analysis.ai_document_request.status.toLowerCase().replace(/_/g, ' ')}
                                    </div>
                                    <ul className="mt-1 space-y-1 text-xs text-muted-foreground">
                                        {analysis.ai_document_request.requested_docs.map((doc) => (
                                            <li key={doc.item_id}>{doc.doc_type}</li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                            {invite.intelligence_generated_at && (
                                <p className="mt-1 text-[11px] text-muted-foreground">
                                    Generated {new Date(invite.intelligence_generated_at).toLocaleString()}
                                </p>
                            )}
                        </div>
                    )}
                    {!analysis && invite.intelligence_status === 'RUNNING' && (
                        <div className="mb-3 flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs text-primary">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Intelligence is running against the submitted documents.
                        </div>
                    )}
                    {analysisError && (
                        <div className="mb-3 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                            {analysisError}
                        </div>
                    )}
                    {invite.items.map((item) => (
                        <div key={item.item_id} className="flex items-start gap-3">
                            {item.submitted
                                ? <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-green-500" />
                                : <div className="mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 border-muted-foreground/40" />}
                            <div className="flex-1 min-w-0 pr-4">
                                <p className="text-sm font-medium">{item.doc_type}</p>
                                {item.submitted && (
                                    <div className="flex items-center gap-3 mt-0.5">
                                        <p className="text-xs text-muted-foreground truncate">
                                            {item.asset_id
                                                ? `Shared from vault · asset ${item.asset_id.slice(0, 8)}…`
                                                : item.upload_note
                                                    ? `Note: "${item.upload_note.slice(0, 80)}${item.upload_note.length > 80 ? '…' : ''}"`
                                                    : 'Submitted'}
                                        </p>
                                        {item.asset_id && (
                                            <Link
                                                to={`/document/${item.asset_id}`}
                                                target="_blank"
                                                className="shrink-0 text-[11px] font-medium text-blue-500 hover:text-blue-400 hover:underline"
                                            >
                                                View Document &#x2197;
                                            </Link>
                                        )}
                                    </div>
                                )}
                                {item.source === 'AI_FOLLOW_UP' && !item.submitted && (
                                    <p className="mt-0.5 text-xs text-yellow-700 dark:text-yellow-400">
                                        AI follow-up for: {item.requested_requirement}
                                    </p>
                                )}
                            </div>
                            <div className="flex items-center justify-end mr-7">
                                {item.submitted
                                    ? <Badge className="bg-green-500/10 text-green-600 border-green-500/30 text-[10px] w-14 justify-center">Done</Badge>
                                    : <Badge variant="outline" className="text-[10px] text-muted-foreground w-14 justify-center">Pending</Badge>}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

export default function OrgTemplateDetailPage() {
    const { templateId } = useParams<{ templateId: string }>();
    const [data, setData] = useState<TemplateDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!templateId) return;
        let active = true;

        docRequestApi
            .getTemplateDetail(templateId)
            .then((result) => {
                if (!active) return;
                setData(result);
                setError(null);
            })
            .catch((e) => {
                if (active) setError(e.message);
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [templateId]);

    useEffect(() => {
        if (!templateId || !data?.invites.some((invite) => invite.intelligence_status === 'RUNNING')) return;

        const interval = window.setInterval(() => {
            docRequestApi
                .getTemplateDetail(templateId)
                .then((result) => {
                    setData(result);
                    setError(null);
                })
                .catch((e) => setError(e.message));
        }, 5000);

        return () => window.clearInterval(interval);
    }, [data, templateId]);

    if (loading) {
        return (
            <div className="space-y-4">
                <Skeleton className="h-8 w-64" />
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-24 w-full" />
            </div>
        );
    }

    if (error || !data) {
        return <p className="text-sm text-destructive">{error ?? 'Failed to load'}</p>;
    }

    const fulfilled = data.invites.filter((i) => i.status === 'FULFILLED').length;
    const partial = data.invites.filter((i) => i.status === 'PARTIALLY_FULFILLED').length;
    const pending = data.invites.filter((i) => i.status === 'PENDING').length;

    return (
        <div className="space-y-6">
            {/* Back link + title */}
            <div>
                <Button variant="ghost" size="sm" className="mb-3 -ml-2 text-muted-foreground" asChild>
                    <Link to="/org/doc-requests">
                        <ArrowLeft className="mr-1.5 h-4 w-4" /> All Requests
                    </Link>
                </Button>
                <h1 className="text-2xl font-semibold">{data.template_name}</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                    Created {new Date(data.created_at).toLocaleDateString()}
                </p>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-3">
                {[
                    { label: 'Pending', value: pending, icon: Clock, color: 'text-primary' },
                    { label: 'Partial', value: partial, icon: AlertCircle, color: 'text-yellow-600' },
                    { label: 'Fulfilled', value: fulfilled, icon: CheckCircle, color: 'text-green-600' },
                ].map(({ label, value, icon: Icon, color }) => (
                    <Card key={label} className="text-center">
                        <CardContent className="py-4">
                            <Icon className={`mx-auto mb-1 h-5 w-5 ${color}`} />
                            <p className="text-2xl font-bold">{value}</p>
                            <p className="text-xs text-muted-foreground">{label}</p>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Required docs */}
            <Card>
                <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base">
                        <FileText className="h-4 w-4 text-primary" /> Required Documents
                    </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-1.5">
                    {data.required_docs.map((d) => (
                        <Badge key={d.item_id} variant="secondary" className="text-xs">{d.doc_type}</Badge>
                    ))}
                </CardContent>
            </Card>

            {/* Invite list */}
            <div>
                <div className="mb-3 flex items-center gap-2">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    <h2 className="text-base font-semibold">Invited Users ({data.invites.length})</h2>
                </div>

                {data.invites.length === 0 && (
                    <p className="text-sm text-muted-foreground">No users invited yet.</p>
                )}

                <div className="space-y-2">
                    {data.invites.map((inv) => (
                        <InviteRow key={inv.invite_id} templateId={data.template_id} invite={inv} />
                    ))}
                </div>
            </div>
        </div>
    );
}