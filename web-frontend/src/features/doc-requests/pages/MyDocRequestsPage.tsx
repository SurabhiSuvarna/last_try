// import { useEffect, useState } from 'react';
// import { FileText, CheckCircle, Clock, AlertCircle, ChevronRight, Loader2 } from 'lucide-react';
// import { Link, useSearchParams } from 'react-router-dom';
// import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
// import { Badge } from '@/components/ui/badge';
// import { Button } from '@/components/ui/button';
// import { Skeleton } from '@/components/ui/skeleton';
// import { EmptyState } from '@/components/ui/empty-state';
// import { docRequestApi, DocRequestInvite, DocRequestItemStatus } from '@/services/docRequest.api';
// import { SubmitItemDrawer } from '../components/SubmitItemDrawer';
// import { ShareSessionModal } from '../components/ShareSessionModal';

// function statusBadge(status: DocRequestInvite['status']) {
//     if (status === 'FULFILLED')
//         return <Badge className="bg-green-500/15 text-green-600 hover:bg-green-500/20 text-xs font-medium"><CheckCircle className="mr-1 h-3.5 w-3.5" />Fulfilled</Badge>;
//     if (status === 'PARTIALLY_FULFILLED')
//         return <Badge className="bg-yellow-500/15 text-yellow-600 hover:bg-yellow-500/20 text-xs font-medium"><AlertCircle className="mr-1 h-3.5 w-3.5" />Partial</Badge>;
//     return <Badge className="bg-primary/10 text-primary hover:bg-primary/20 text-xs font-medium"><Clock className="mr-1 h-3.5 w-3.5" />Pending</Badge>;
// }

// export default function MyDocRequestsPage() {
//     const [searchParams, setSearchParams] = useSearchParams();
//     const focusedInviteId = searchParams.get('invite');
//     const isPostingFlow = searchParams.get('source') === 'posting';
//     const pendingDocsParam = searchParams.get('pending');
//     const [invites, setInvites] = useState<DocRequestInvite[]>([]);

//     let pendingDocTypes: string[] | null = null;
//     if (pendingDocsParam) {
//         try {
//             const parsed = JSON.parse(pendingDocsParam);
//             if (Array.isArray(parsed)) {
//                 pendingDocTypes = parsed.map((doc) => String(doc).toLowerCase());
//             }
//         } catch {
//             pendingDocTypes = null;
//         }
//     }

//     const effectiveFocusedInviteId = focusedInviteId
//         ?? (isPostingFlow && pendingDocTypes?.length && invites.length === 1
//             ? invites[0]?.invite_id
//             : null);
//     const [loading, setLoading] = useState(true);
//     const [error, setError] = useState<string | null>(null);
//     const [selected, setSelected] = useState<{ invite: DocRequestInvite; item: DocRequestItemStatus } | null>(null);
//     const [shareSessionInvite, setShareSessionInvite] = useState<DocRequestInvite | null>(null);
//     const [pausedAutoFlowInviteId, setPausedAutoFlowInviteId] = useState<string | null>(null);

//     function refresh() {
//         setLoading(true);
//         docRequestApi
//             .listMyInvites()
//             .then(setInvites)
//             .catch((e) => setError(e.message))
//             .finally(() => setLoading(false));
//     }

//     useEffect(refresh, []);

//     useEffect(() => {
//         if (loading || !effectiveFocusedInviteId || selected || pausedAutoFlowInviteId === effectiveFocusedInviteId) {
//             return;
//         }

//         const invite = invites.find((entry) => entry.invite_id === effectiveFocusedInviteId);
//         if (!invite || invite.status === 'FULFILLED') {
//             return;
//         }

//         const nextItem = invite.items.find((item) => {
//             if (isPostingFlow && pendingDocTypes?.length) {
//                 return !item.submitted && pendingDocTypes.includes(item.doc_type.toLowerCase());
//             }
//             return !item.submitted;
//         });
//         if (nextItem) {
//             setSelected({ invite, item: nextItem });
//         }
//     }, [focusedInviteId, invites, loading, pausedAutoFlowInviteId, selected, isPostingFlow, pendingDocTypes]);

//     function exitFocusedFlow() {
//         if (effectiveFocusedInviteId) {
//             setPausedAutoFlowInviteId(effectiveFocusedInviteId);
//         }
//         setSelected(null);
//     }

//     const focusedInvite = effectiveFocusedInviteId
//         ? invites.find((invite) => invite.invite_id === effectiveFocusedInviteId)
//         : undefined;
//     const focusedInviteComplete = focusedInvite?.status === 'FULFILLED';
//     const focusedInviteNextItem = focusedInvite?.items.find((item) => {
//         if (isPostingFlow && pendingDocTypes?.length) {
//             return !item.submitted && pendingDocTypes.includes(item.doc_type.toLowerCase());
//         }
//         return !item.submitted;
//     }) ?? null;

//     return (
//         <div className="space-y-6">
//             <div className="flex flex-wrap items-start justify-between gap-3">
//                 <div>
//                     <h1 className="text-2xl font-semibold">Organization Requests</h1>
//                     <p className="mt-1 text-sm text-muted-foreground">
//                         Organizations have requested these documents from you.
//                     </p>
//                 </div>
//                 <Button variant="outline" asChild>
//                     <Link to="/doc-requests/share">Go to Direct Share</Link>
//                 </Button>
//             </div>

//             {loading && (
//                 <div className="space-y-3">
//                     <Skeleton className="h-40 w-full rounded-xl" />
//                     <Skeleton className="h-40 w-full rounded-xl" />
//                 </div>
//             )}
//             {error && <p className="text-sm text-destructive">{error}</p>}

//             {focusedInvite && isPostingFlow && (
//                 <div className="flex items-start gap-3 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3">
//                     <FileText className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
//                     <div>
//                         <p className="text-sm font-medium">Continue your posting application</p>
//                         <p className="mt-0.5 text-xs text-muted-foreground">
//                             {focusedInviteComplete
//                                 ? 'All requested documents for this posting application have been submitted.'
//                                 : 'Submit the requested documents here. The next missing document opens automatically.'}
//                         </p>
//                     </div>
//                 </div>
//             )}

//             {!loading && !error && !invites.length && (
//                 <EmptyState
//                     title="No pending requests"
//                     description="When an organization invites you to submit documents, they'll appear here."
//                 />
//             )}

//             <div className="space-y-4">
//                 {invites.map((inv) => {
//                     const submittedCount = inv.items.filter((i) => i.submitted).length;
//                     const totalCount = inv.items.length;
//                     const shouldFilterPendingItems = isPostingFlow && pendingDocTypes?.length && (
//                         effectiveFocusedInviteId
//                             ? inv.invite_id === effectiveFocusedInviteId
//                             : invites.length === 1
//                     );
//                     const displayItems = shouldFilterPendingItems
//                         ? inv.items.filter((item) => pendingDocTypes.includes(item.doc_type.toLowerCase()))
//                         : inv.items;

//                     return (
//                         <Card
//                             key={inv.invite_id}
//                             className={`overflow-hidden ${inv.invite_id === effectiveFocusedInviteId ? 'border-primary/50 shadow-sm' : ''}`}
//                         >
//                             <CardHeader className="pb-3">
//                                 <div className="flex items-start justify-between gap-3">
//                                     <div className="flex items-center gap-2.5">
//                                         <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
//                                             <FileText className="h-4 w-4 text-primary" />
//                                         </div>
//                                         <div>
//                                             <CardTitle className="text-base leading-tight">{inv.template_name}</CardTitle>
//                                             <CardDescription className="mt-0.5 text-xs">
//                                                 Received {new Date(inv.created_at).toLocaleDateString()}
//                                                 {inv.fulfilled_at && ` · Completed ${new Date(inv.fulfilled_at).toLocaleDateString()}`}
//                                             </CardDescription>
//                                         </div>
//                                     </div>
//                                     <div className="flex items-center gap-2">
//                                         {statusBadge(inv.status)}
//                                         <Button
//                                             size="sm"
//                                             variant="outline"
//                                             className="h-7 rounded-lg text-xs"
//                                             onClick={() => setShareSessionInvite(inv)}
//                                         >
//                                             Share Session
//                                         </Button>
//                                     </div>
//                                 </div>

//                                 {/* Progress bar */}
//                                 <div className="mt-3 space-y-1.5">
//                                     <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted/60">
//                                         <div
//                                             className="h-full rounded-full bg-primary transition-all duration-500"
//                                             style={{ width: totalCount > 0 ? `${(submittedCount / totalCount) * 100}%` : '0%' }}
//                                         />
//                                     </div>
//                                     <p className="text-xs text-muted-foreground">
//                                         {submittedCount} of {totalCount} document{totalCount !== 1 ? 's' : ''} submitted
//                                     </p>
//                                 </div>
//                             </CardHeader>

//                             <CardContent className="border-t pt-3">
//                                 <div className="space-y-2">
//                                     {displayItems.map((item) => (
//                                         <div
//                                             key={item.item_id}
//                                             className={`flex items-center justify-between rounded-lg border px-3 py-2.5 transition-colors ${item.submitted
//                                                     ? 'border-green-500/30 bg-green-500/5'
//                                                     : 'border-border bg-muted/20 hover:bg-muted/40'
//                                                 }`}
//                                         >
//                                             <div className="flex items-center gap-2.5">
//                                                 {item.submitted ? (
//                                                     <CheckCircle className="h-4 w-4 shrink-0 text-green-500" />
//                                                 ) : (
//                                                     <div className="h-4 w-4 shrink-0 rounded-full border-2 border-muted-foreground/40" />
//                                                 )}
//                                                 <div>
//                                                     <p className="text-sm font-medium leading-none">{item.doc_type}</p>
//                                                     {item.submitted && (
//                                                         <p className="mt-0.5 text-xs text-muted-foreground">
//                                                             {item.asset_id ? 'Shared from vault' : 'Submitted with note'}
//                                                         </p>
//                                                     )}
//                                                 </div>
//                                             </div>

//                                             {!item.submitted && inv.status !== 'FULFILLED' && (
//                                                 <Button
//                                                     size="sm"
//                                                     variant="outline"
//                                                     className="h-7 shrink-0 rounded-lg text-xs"
//                                                     onClick={() => setSelected({ invite: inv, item })}
//                                                 >
//                                                     Submit <ChevronRight className="ml-1 h-3.5 w-3.5" />
//                                                 </Button>
//                                             )}

//                                             {item.submitted && (
//                                                 <Button
//                                                     size="sm"
//                                                     variant="ghost"
//                                                     className="h-7 shrink-0 rounded-lg text-xs text-muted-foreground"
//                                                     onClick={() => setSelected({ invite: inv, item })}
//                                                 >
//                                                     Change
//                                                 </Button>
//                                             )}
//                                         </div>
//                                     ))}
//                                 </div>
//                             </CardContent>
//                         </Card>
//                     );
//                 })}
//             </div>

//             {selected && (
//                 <SubmitItemDrawer
//                     invite={selected.invite}
//                     item={selected.item}
//                     onClose={exitFocusedFlow}
//                     onSubmitted={() => {
//                         setSelected(null);
//                         refresh();
//                     }}
//                 />
//             )}

//             {shareSessionInvite && (
//                 <ShareSessionModal
//                     invite={shareSessionInvite}
//                     onClose={() => setShareSessionInvite(null)}
//                     onCompleted={refresh}
//                 />
//             )}
//         </div>
//     );
// }

import { useEffect, useState } from 'react';
import { FileText, CheckCircle, Clock, AlertCircle, ChevronRight, Sparkles } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { docRequestApi, DocRequestInvite, DocRequestItemStatus } from '@/services/docRequest.api';
import { SubmitItemDrawer } from '../components/SubmitItemDrawer';
import { ShareSessionModal } from '../components/ShareSessionModal';

function statusBadge(status: DocRequestInvite['status']) {
    if (status === 'FULFILLED')
        return <Badge className="bg-green-500/15 text-green-600 hover:bg-green-500/20 text-xs font-medium"><CheckCircle className="mr-1 h-3.5 w-3.5" />Fulfilled</Badge>;
    if (status === 'PARTIALLY_FULFILLED')
        return <Badge className="bg-yellow-500/15 text-yellow-600 hover:bg-yellow-500/20 text-xs font-medium"><AlertCircle className="mr-1 h-3.5 w-3.5" />Partial</Badge>;
    return <Badge className="bg-primary/10 text-primary hover:bg-primary/20 text-xs font-medium"><Clock className="mr-1 h-3.5 w-3.5" />Pending</Badge>;
}

export default function MyDocRequestsPage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const focusedInviteId = searchParams.get('invite');
    const isPostingFlow = searchParams.get('source') === 'posting';
    const pendingDocsParam = searchParams.get('pending');
    const [invites, setInvites] = useState<DocRequestInvite[]>([]);

    let pendingDocTypes: string[] | null = null;
    if (pendingDocsParam) {
        try {
            const parsed = JSON.parse(pendingDocsParam);
            if (Array.isArray(parsed)) {
                pendingDocTypes = parsed.map((doc) => String(doc).toLowerCase());
            }
        } catch {
            pendingDocTypes = null;
        }
    }

    const effectiveFocusedInviteId = focusedInviteId
        ?? (isPostingFlow && pendingDocTypes?.length && invites.length === 1
            ? invites[0]?.invite_id
            : null);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [selected, setSelected] = useState<{ invite: DocRequestInvite; item: DocRequestItemStatus } | null>(null);
    const [shareSessionInvite, setShareSessionInvite] = useState<DocRequestInvite | null>(null);
    const [pausedAutoFlowInviteId, setPausedAutoFlowInviteId] = useState<string | null>(null);

    function refresh() {
        setLoading(true);
        docRequestApi
            .listMyInvites()
            .then(setInvites)
            .catch((e) => setError(e.message))
            .finally(() => setLoading(false));
    }

    useEffect(refresh, []);

    useEffect(() => {
        if (loading || !effectiveFocusedInviteId || selected || pausedAutoFlowInviteId === effectiveFocusedInviteId) {
            return;
        }

        const invite = invites.find((entry) => entry.invite_id === effectiveFocusedInviteId);
        if (!invite || invite.status === 'FULFILLED') {
            return;
        }

        const nextItem = invite.items.find((item) => {
            if (isPostingFlow && pendingDocTypes?.length) {
                return !item.submitted && pendingDocTypes.includes(item.doc_type.toLowerCase());
            }
            return !item.submitted;
        });
        if (nextItem) {
            setSelected({ invite, item: nextItem });
        }
    }, [focusedInviteId, invites, loading, pausedAutoFlowInviteId, selected, isPostingFlow, pendingDocTypes]);

    function exitFocusedFlow() {
        if (effectiveFocusedInviteId) {
            setPausedAutoFlowInviteId(effectiveFocusedInviteId);
        }
        setSelected(null);
    }

    const focusedInvite = effectiveFocusedInviteId
        ? invites.find((invite) => invite.invite_id === effectiveFocusedInviteId)
        : undefined;
    const focusedInviteComplete = focusedInvite?.status === 'FULFILLED';
    const focusedInviteNextItem = focusedInvite?.items.find((item) => {
        if (isPostingFlow && pendingDocTypes?.length) {
            return !item.submitted && pendingDocTypes.includes(item.doc_type.toLowerCase());
        }
        return !item.submitted;
    }) ?? null;

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-semibold">Organization Requests</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Organizations have requested these documents from you.
                    </p>
                </div>
                <Button variant="outline" asChild>
                    <Link to="/doc-requests/share">Go to Direct Share</Link>
                </Button>
            </div>

            {loading && (
                <div className="space-y-3">
                    <Skeleton className="h-40 w-full rounded-xl" />
                    <Skeleton className="h-40 w-full rounded-xl" />
                </div>
            )}
            {error && <p className="text-sm text-destructive">{error}</p>}

            {focusedInvite && isPostingFlow && (
                <div className="flex items-start gap-3 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3">
                    <FileText className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <div>
                        <p className="text-sm font-medium">Continue your posting application</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            {focusedInviteComplete
                                ? 'All requested documents for this posting application have been submitted.'
                                : 'Submit the requested documents here. The next missing document opens automatically.'}
                        </p>
                    </div>
                </div>
            )}

            {!loading && !error && !invites.length && (
                <EmptyState
                    title="No pending requests"
                    description="When an organization invites you to submit documents, they'll appear here."
                />
            )}

            <div className="space-y-4">
                {invites.map((inv) => {
                    const submittedCount = inv.items.filter((i) => i.submitted).length;
                    const totalCount = inv.items.length;
                    const shouldFilterPendingItems = isPostingFlow && pendingDocTypes?.length && (
                        effectiveFocusedInviteId
                            ? inv.invite_id === effectiveFocusedInviteId
                            : invites.length === 1
                    );
                    const displayItems = shouldFilterPendingItems
                        ? inv.items.filter((item) => pendingDocTypes!.includes(item.doc_type.toLowerCase()))
                        : inv.items;

                    return (
                        <Card
                            key={inv.invite_id}
                            className={`overflow-hidden ${inv.invite_id === effectiveFocusedInviteId ? 'border-primary/50 shadow-sm' : ''}`}
                        >
                            <CardHeader className="pb-3">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-center gap-2.5">
                                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                                            <FileText className="h-4 w-4 text-primary" />
                                        </div>
                                        <div>
                                            <CardTitle className="text-base leading-tight">{inv.template_name}</CardTitle>
                                            <CardDescription className="mt-0.5 text-xs">
                                                Received {new Date(inv.created_at).toLocaleDateString()}
                                                {inv.fulfilled_at && ` · Completed ${new Date(inv.fulfilled_at).toLocaleDateString()}`}
                                            </CardDescription>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {statusBadge(inv.status)}
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            className="h-7 rounded-lg text-xs"
                                            onClick={() => setShareSessionInvite(inv)}
                                        >
                                            Share Session
                                        </Button>
                                    </div>
                                </div>

                                {/* Progress bar */}
                                <div className="mt-3 space-y-1.5">
                                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted/60">
                                        <div
                                            className="h-full rounded-full bg-primary transition-all duration-500"
                                            style={{ width: totalCount > 0 ? `${(submittedCount / totalCount) * 100}%` : '0%' }}
                                        />
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                        {submittedCount} of {totalCount} document{totalCount !== 1 ? 's' : ''} submitted
                                    </p>
                                </div>
                            </CardHeader>

                            <CardContent className="border-t pt-3">
                                <div className="space-y-2">
                                    {displayItems.map((item) => (
                                        <div
                                            key={item.item_id}
                                            className={`flex items-center justify-between rounded-lg border px-3 py-2.5 transition-colors ${item.submitted
                                                    ? 'border-green-500/30 bg-green-500/5'
                                                    : 'border-border bg-muted/20 hover:bg-muted/40'
                                                }`}
                                        >
                                            <div className="flex items-center gap-2.5">
                                                {item.submitted ? (
                                                    <CheckCircle className="h-4 w-4 shrink-0 text-green-500" />
                                                ) : (
                                                    <div className="h-4 w-4 shrink-0 rounded-full border-2 border-muted-foreground/40" />
                                                )}
                                                <div>
                                                    <p className="text-sm font-medium leading-none">{item.doc_type}</p>
                                                    {item.source === 'AI_FOLLOW_UP' && !item.submitted && (
                                                        <p className="mt-1 flex items-center gap-1 text-xs text-yellow-700 dark:text-yellow-400">
                                                            <Sparkles className="h-3 w-3" />
                                                            Additional evidence requested after claim verification
                                                        </p>
                                                    )}
                                                    {item.submitted && (
                                                        <p className="mt-0.5 text-xs text-muted-foreground">
                                                            {item.asset_id ? 'Shared from vault' : 'Submitted with note'}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>

                                            {!item.submitted && inv.status !== 'FULFILLED' && (
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    className="h-7 shrink-0 rounded-lg text-xs"
                                                    onClick={() => setSelected({ invite: inv, item })}
                                                >
                                                    Submit <ChevronRight className="ml-1 h-3.5 w-3.5" />
                                                </Button>
                                            )}

                                            {item.submitted && (
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    className="h-7 shrink-0 rounded-lg text-xs text-muted-foreground"
                                                    onClick={() => setSelected({ invite: inv, item })}
                                                >
                                                    Change
                                                </Button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>
                    );
                })}
            </div>

            {selected && (
                <SubmitItemDrawer
                    invite={selected.invite}
                    item={selected.item}
                    onClose={exitFocusedFlow}
                    onSubmitted={() => {
                        setSelected(null);
                        refresh();
                    }}
                />
            )}

            {shareSessionInvite && (
                <ShareSessionModal
                    invite={shareSessionInvite}
                    onClose={() => setShareSessionInvite(null)}
                    onCompleted={refresh}
                />
            )}
        </div>
    );
}