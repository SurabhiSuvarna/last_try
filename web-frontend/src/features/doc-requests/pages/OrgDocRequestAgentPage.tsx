// import { useState, useRef, useEffect } from 'react';
// import { Send, Upload, CheckCircle, Loader2, Bot, User, FileText, Copy, ExternalLink } from 'lucide-react';
// import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
// import { Button } from '@/components/ui/button';
// import { Textarea } from '@/components/ui/textarea';
// import { docRequestApi, DocAgentMessage, DocAgentResponse } from '@/services/docRequest.api';
// import { API_BASE_URL } from '@/lib/apiConfig';

// type DisplayMessage = DocAgentMessage & { id: string; displayContent?: string; };

// function toErrorMessage(error: unknown): string {
//     return error instanceof Error ? error.message : 'Unknown error';
// }

// function buildAssistantMessageContent(res: DocAgentResponse): string {
//     const baseReply = (res.reply || '').trim();
//     const suggestions = res.suggestions ?? [];

//     if (!['parse', 'confirm'].includes(res.phase) || suggestions.length === 0) {
//         return baseReply;
//     }

//     if (/suggestions before sending/i.test(baseReply)) {
//         return baseReply;
//     }

//     const suggestionLines = suggestions.map((item, index) => `${index + 1}. ${item}`).join('\n');
//     return `${baseReply}\n\nSuggestions Before Sending\nReview these improvements before confirming invitation dispatch.\n${suggestionLines}`;
// }

// function normalizePostingUrlForDisplay(postingUrl: string): string {
//     if (typeof window === 'undefined') return postingUrl;
//     try {
//         const url = new URL(postingUrl);
//         const apiUrl = new URL(API_BASE_URL);
//         if (url.pathname.startsWith('/posting/') && url.origin === apiUrl.origin) {
//             return `${window.location.origin}${url.pathname}`;
//         }
//     } catch {
//         return postingUrl;
//     }
//     return postingUrl;
// }

// export default function OrgDocRequestAgentPage() {
//     const [messages, setMessages] = useState<DisplayMessage[]>([
//         {
//             id: 'init',
//             role: 'assistant',
//             content:
//                 "Hi! I'm Certisure's Document Request Agent. Paste your requirements text below (or upload a file) — I'll extract required documents, confirm with you, then publish a shareable posting link. If you include email addresses in the text, I'll also send individual invitations.",
//         },
//     ]);
//     const [input, setInput] = useState('');
//     const [loading, setLoading] = useState(false);
//     const [agentState, setAgentState] = useState<DocAgentResponse | null>(null);
//     const [copied, setCopied] = useState(false);
//     const bottomRef = useRef<HTMLDivElement>(null);
//     const fileRef = useRef<HTMLInputElement>(null);
//     const postingUrl = agentState?.dispatch_result?.posting_url
//         ? normalizePostingUrlForDisplay(agentState.dispatch_result.posting_url)
//         : '';

//     useEffect(() => {
//         bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
//     }, [messages]);

//     async function sendMessage(text: string) {
//         if (!text.trim() || loading) return;
//         const userMsg: DisplayMessage = { id: Date.now().toString(), role: 'user', content: text };
//         const updated = [...messages, userMsg];
//         setMessages(updated);
//         setInput('');
//         setLoading(true);

//         try {
//             const chatHistory: DocAgentMessage[] = updated
//                 .filter((m) => m.id !== 'init')
//                 .map(({ role, content }) => ({ role, content }));

//             const res = await docRequestApi.chat(chatHistory);
//             setAgentState(res);
//             const assistantContent = buildAssistantMessageContent(res);
//             setMessages((prev) => [
//                 ...prev,
//                 { id: (Date.now() + 1).toString(), role: 'assistant', content: assistantContent },
//             ]);
//         } catch (e: unknown) {
//             setMessages((prev) => [
//                 ...prev,
//                 { id: (Date.now() + 1).toString(), role: 'assistant', content: `⚠️ Error: ${toErrorMessage(e)}` },
//             ]);
//         } finally {
//             setLoading(false);
//         }
//     }

//     async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
//         const file = e.target.files?.[0];
//         if (!file) return;
//         setLoading(true);
//         try {
//             const { text } = await docRequestApi.uploadFile(file);
//             setLoading(false);
//             const fullContent = `[File Content Extracted: ${file.name}]\n\n${text}`;
//             // Store the full content for the AI, but show only a pretty badge to the user
//             const userMsg: DisplayMessage = {
//                 id: Date.now().toString(),
//                 role: 'user',
//                 content: fullContent,
//                 displayContent: `__FILE__:${file.name}`,
//             };
//             const updated = [...messages, userMsg];
//             setMessages(updated);
//             setInput('');
//             setLoading(true);
//             try {
//                 const chatHistory: DocAgentMessage[] = updated
//                     .filter((m) => m.id !== 'init')
//                     .map(({ role, content }) => ({ role, content }));
//                 const res = await docRequestApi.chat(chatHistory);
//                 setAgentState(res);
//                 const assistantContent = buildAssistantMessageContent(res);
//                 setMessages((prev) => [
//                     ...prev,
//                     { id: (Date.now() + 1).toString(), role: 'assistant', content: assistantContent },
//                 ]);
//             } catch (e: unknown) {
//                 setMessages((prev) => [
//                     ...prev,
//                     { id: (Date.now() + 1).toString(), role: 'assistant', content: `⚠️ Error: ${toErrorMessage(e)}` },
//                 ]);
//             } finally {
//                 setLoading(false);
//             }
//         } catch (err: unknown) {
//             setMessages((prev) => [
//                 ...prev,
//                 { id: Date.now().toString(), role: 'assistant', content: `⚠️ Upload error: ${toErrorMessage(err)}` },
//             ]);
//             setLoading(false);
//         } finally {
//             e.target.value = '';
//         }
//     }

//     const isDone = agentState?.phase === 'done';

//     return (
//         <div className="mx-auto max-w-3xl space-y-4 py-2">
//             <div>
//                 <h1 className="text-2xl font-semibold">AI Document Request</h1>
//                 <p className="text-sm text-muted-foreground">
//                     Paste requirements text or upload a PDF — the agent handles the rest.
//                 </p>
//             </div>

//             {/* Done banner */}
//             {isDone && agentState?.dispatch_result && (
//                 <Card className="border-green-500/40 bg-green-500/5">
//                     <CardContent className="pt-4 space-y-3">
//                         <div className="flex items-center gap-3">
//                             <CheckCircle className="h-5 w-5 text-green-500 shrink-0" />
//                             <div>
//                                 <p className="font-medium text-green-600">Request published!</p>
//                                 {agentState.dispatch_result.invites_sent !== undefined && (
//                                     <p className="text-xs text-muted-foreground">
//                                         {agentState.dispatch_result.invites_sent} email invitation
//                                         {agentState.dispatch_result.invites_sent !== 1 ? 's' : ''} sent
//                                     </p>
//                                 )}
//                             </div>
//                         </div>
//                         {/* Posting link */}
//                         <div className="rounded-lg border border-green-500/30 bg-background px-3 py-2">
//                             <p className="text-xs text-muted-foreground mb-1.5 font-medium">Shareable posting link</p>
//                             <div className="flex items-center gap-2">
//                                 <code className="flex-1 text-xs text-foreground truncate">
//                                     {postingUrl}
//                                 </code>
//                                 <Button
//                                     id="copy-posting-url-btn"
//                                     size="sm"
//                                     variant="outline"
//                                     className="h-7 shrink-0 rounded-lg text-xs gap-1.5"
//                                     onClick={() => {
//                                         navigator.clipboard.writeText(postingUrl);
//                                         setCopied(true);
//                                         setTimeout(() => setCopied(false), 2000);
//                                     }}
//                                 >
//                                     {copied ? <CheckCircle className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
//                                     {copied ? 'Copied' : 'Copy'}
//                                 </Button>
//                                 <Button
//                                     id="open-posting-url-btn"
//                                     size="sm"
//                                     variant="ghost"
//                                     className="h-7 shrink-0 rounded-lg text-xs"
//                                     asChild
//                                 >
//                                     <a href={postingUrl} target="_blank" rel="noreferrer">
//                                         <ExternalLink className="h-3.5 w-3.5" />
//                                     </a>
//                                 </Button>
//                             </div>
//                         </div>
//                         <p className="text-xs text-muted-foreground">
//                             Template: <strong>{agentState.parsed?.template_name}</strong>
//                         </p>
//                     </CardContent>
//                 </Card>
//             )}

//             {/* Parsed summary chip */}
//             {agentState?.parsed && !isDone && (
//                 <Card className="border-primary/30 bg-primary/5">
//                     <CardHeader className="pb-2 pt-3">
//                         <CardTitle className="text-sm">Extracted So Far</CardTitle>
//                     </CardHeader>
//                     <CardContent className="space-y-1 text-sm">
//                         <p><span className="font-medium">Template:</span> {agentState.parsed.template_name}</p>
//                         <p><span className="font-medium">Docs:</span> {agentState.parsed.required_docs.join(', ')}</p>
//                         {agentState.parsed.emails.length > 0 && (
//                             <p>
//                                 <span className="font-medium">Emails ({agentState.parsed.emails.length}):</span>{' '}
//                                 {agentState.parsed.emails.slice(0, 3).join(', ')}
//                                 {agentState.parsed.emails.length > 3 ? ` +${agentState.parsed.emails.length - 3} more` : ''}
//                             </p>
//                         )}
//                     </CardContent>
//                 </Card>
//             )}

//             {/* Chat window */}
//             <Card className="flex flex-col">
//                 <CardContent className="flex max-h-[460px] flex-col gap-3 overflow-y-auto p-4 pt-4">
//                     {messages.map((msg) => {
//                         const isFile = msg.displayContent?.startsWith('__FILE__:');
//                         const fileName = isFile ? msg.displayContent!.replace('__FILE__:', '') : null;
//                         return (
//                             <div
//                                 key={msg.id}
//                                 className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
//                             >
//                                 <div
//                                     className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${msg.role === 'user'
//                                         ? 'bg-primary text-primary-foreground'
//                                         : 'border border-border bg-muted text-muted-foreground'
//                                         }`}
//                                 >
//                                     {msg.role === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
//                                 </div>
//                                 {isFile ? (
//                                     <div className="flex items-center gap-3 rounded-2xl rounded-tr-sm bg-primary/20 border border-primary/30 px-4 py-3 text-sm max-w-[80%]">
//                                         <FileText className="h-5 w-5 shrink-0 text-primary" />
//                                         <div>
//                                             <p className="font-semibold text-foreground text-sm">{fileName}</p>
//                                             <p className="text-xs text-muted-foreground mt-0.5">File uploaded · content extracted</p>
//                                         </div>
//                                     </div>
//                                 ) : (
//                                     <div
//                                         className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${msg.role === 'user'
//                                             ? 'rounded-tr-sm bg-primary text-primary-foreground whitespace-pre-wrap'
//                                             : 'rounded-tl-sm border border-border bg-muted/40 text-foreground whitespace-pre-wrap'
//                                             }`}
//                                     >
//                                         {msg.content}
//                                     </div>
//                                 )}
//                             </div>
//                         );
//                     })}
//                     {loading && (
//                         <div className="flex gap-3 flex-row">
//                             <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground">
//                                 <Bot className="h-4 w-4" />
//                             </div>
//                             <div className="rounded-2xl rounded-tl-sm border border-border bg-muted/40 px-4 py-3">
//                                 <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
//                             </div>
//                         </div>
//                     )}
//                     <div ref={bottomRef} />
//                 </CardContent>

//                 {/* Input bar */}
//                 {!isDone && (
//                     <div className="border-t bg-muted/20 p-4">
//                         <div className="flex flex-col overflow-hidden rounded-2xl border border-input bg-background shadow-sm focus-within:ring-1 focus-within:ring-primary">
//                             <Textarea
//                                 placeholder="Paste requirements or upload a file (PDF, DOCX, XLSX, CSV, TXT)..."
//                                 className="min-h-[72px] w-full resize-none border-0 bg-transparent p-4 text-sm focus-visible:ring-0 focus-visible:ring-offset-0 shadow-none"
//                                 value={input}
//                                 onChange={(e) => setInput(e.target.value)}
//                                 onKeyDown={(e) => {
//                                     if (e.key === 'Enter' && !e.shiftKey) {
//                                         e.preventDefault();
//                                         sendMessage(input);
//                                     }
//                                 }}
//                                 disabled={loading}
//                             />
//                             <div className="flex items-center justify-between bg-transparent p-2 pt-0">
//                                 <div>
//                                     <Button
//                                         size="sm"
//                                         variant="ghost"
//                                         className="h-8 gap-2 rounded-xl text-muted-foreground hover:text-foreground"
//                                         onClick={() => fileRef.current?.click()}
//                                         disabled={loading}
//                                         title="Upload PDF"
//                                         type="button"
//                                     >
//                                         <Upload className="h-4 w-4" />
//                                         <span>Upload File</span>
//                                     </Button>
//                                     <input
//                                         ref={fileRef}
//                                         type="file"
//                                         accept=".pdf,.docx,.xlsx,.xls,.csv,.txt"
//                                         className="hidden"
//                                         onChange={handleFileUpload}
//                                     />
//                                 </div>
//                                 <Button
//                                     size="sm"
//                                     className="h-8 gap-1.5 rounded-xl px-3"
//                                     onClick={() => sendMessage(input)}
//                                     disabled={loading || !input.trim()}
//                                     type="button"
//                                 >
//                                     <span>Send</span>
//                                     <Send className="h-3.5 w-3.5" />
//                                 </Button>
//                             </div>
//                         </div>
//                         <div className="mt-2 flex items-center justify-between px-1 text-xs text-muted-foreground">
//                             <span>Shift + Enter for new line</span>
//                             <span>Supports PDF, DOCX, XLSX, CSV, TXT</span>
//                         </div>
//                     </div>
//                 )}
//             </Card>
//         </div>
//     );
// }

import { useState, useRef, useEffect } from 'react';
import { Send, Upload, CheckCircle, Loader2, Bot, User, FileText, Copy, ExternalLink } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { docRequestApi, DocAgentMessage, DocAgentResponse } from '@/services/docRequest.api';
import { API_BASE_URL } from '@/lib/apiConfig';

type DisplayMessage = DocAgentMessage & { id: string; displayContent?: string; };

function toErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Unknown error';
}

function buildAssistantMessageContent(res: DocAgentResponse): string {
    const baseReply = (res.reply || '').trim();
    const suggestions = res.suggestions ?? [];

    if (!['parse', 'confirm'].includes(res.phase) || suggestions.length === 0) {
        return baseReply;
    }

    if (/suggestions before sending/i.test(baseReply)) {
        return baseReply;
    }

    const suggestionLines = suggestions.map((item, index) => `${index + 1}. ${item}`).join('\n');
    return `${baseReply}\n\nSuggestions Before Sending\nReview these improvements before confirming invitation dispatch.\n${suggestionLines}`;
}

function normalizePostingUrlForDisplay(postingUrl: string): string {
    if (typeof window === 'undefined') return postingUrl;
    try {
        const url = new URL(postingUrl);
        const apiUrl = new URL(API_BASE_URL);
        if (url.pathname.startsWith('/posting/') && url.origin === apiUrl.origin) {
            return `${window.location.origin}${url.pathname}`;
        }
    } catch {
        return postingUrl;
    }
    return postingUrl;
}

export default function OrgDocRequestAgentPage() {
    const [messages, setMessages] = useState<DisplayMessage[]>([
        {
            id: 'init',
            role: 'assistant',
            content:
                "Hi! I'm Certisure's Document Request Agent. Paste your requirements text below (or upload a file) — I'll extract required documents, confirm with you, then publish a shareable posting link. If you include email addresses in the text, I'll also send individual invitations.",
        },
    ]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [agentState, setAgentState] = useState<DocAgentResponse | null>(null);
    const [copied, setCopied] = useState(false);
    const bottomRef = useRef<HTMLDivElement>(null);
    const fileRef = useRef<HTMLInputElement>(null);
    const postingUrl = agentState?.dispatch_result?.posting_url
        ? normalizePostingUrlForDisplay(agentState.dispatch_result.posting_url)
        : '';

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    async function sendMessage(text: string) {
        if (!text.trim() || loading) return;
        const userMsg: DisplayMessage = { id: Date.now().toString(), role: 'user', content: text };
        const updated = [...messages, userMsg];
        setMessages(updated);
        setInput('');
        setLoading(true);

        try {
            const chatHistory: DocAgentMessage[] = updated
                .filter((m) => m.id !== 'init')
                .map(({ role, content }) => ({ role, content }));

            const res = await docRequestApi.chat(chatHistory);
            setAgentState(res);
            const assistantContent = buildAssistantMessageContent(res);
            setMessages((prev) => [
                ...prev,
                { id: (Date.now() + 1).toString(), role: 'assistant', content: assistantContent },
            ]);
        } catch (e: unknown) {
            setMessages((prev) => [
                ...prev,
                { id: (Date.now() + 1).toString(), role: 'assistant', content: `⚠️ Error: ${toErrorMessage(e)}` },
            ]);
        } finally {
            setLoading(false);
        }
    }

    async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        if (!file) return;
        setLoading(true);
        try {
            const { text } = await docRequestApi.uploadFile(file);
            setLoading(false);
            const fullContent = `[File Content Extracted: ${file.name}]\n\n${text}`;
            // Store the full content for the AI, but show only a pretty badge to the user
            const userMsg: DisplayMessage = {
                id: Date.now().toString(),
                role: 'user',
                content: fullContent,
                displayContent: `__FILE__:${file.name}`,
            };
            const updated = [...messages, userMsg];
            setMessages(updated);
            setInput('');
            setLoading(true);
            try {
                const chatHistory: DocAgentMessage[] = updated
                    .filter((m) => m.id !== 'init')
                    .map(({ role, content }) => ({ role, content }));
                const res = await docRequestApi.chat(chatHistory);
                setAgentState(res);
                const assistantContent = buildAssistantMessageContent(res);
                setMessages((prev) => [
                    ...prev,
                    { id: (Date.now() + 1).toString(), role: 'assistant', content: assistantContent },
                ]);
            } catch (e: unknown) {
                setMessages((prev) => [
                    ...prev,
                    { id: (Date.now() + 1).toString(), role: 'assistant', content: `⚠️ Error: ${toErrorMessage(e)}` },
                ]);
            } finally {
                setLoading(false);
            }
        } catch (err: unknown) {
            setMessages((prev) => [
                ...prev,
                { id: Date.now().toString(), role: 'assistant', content: `⚠️ Upload error: ${toErrorMessage(err)}` },
            ]);
            setLoading(false);
        } finally {
            e.target.value = '';
        }
    }

    const isDone = agentState?.phase === 'done';

    return (
        <div className="mx-auto max-w-3xl space-y-4 py-2">
            <div>
                <h1 className="text-2xl font-semibold">AI Document Request</h1>
                <p className="text-sm text-muted-foreground">
                    Paste requirements text or upload a PDF — the agent handles the rest.
                </p>
            </div>

            {/* Done banner */}
            {isDone && agentState?.dispatch_result && (
                <Card className="border-green-500/40 bg-green-500/5">
                    <CardContent className="pt-4 space-y-3">
                        <div className="flex items-center gap-3">
                            <CheckCircle className="h-5 w-5 text-green-500 shrink-0" />
                            <div>
                                <p className="font-medium text-green-600">Request published!</p>
                                {agentState.dispatch_result.invites_sent !== undefined && (
                                    <p className="text-xs text-muted-foreground">
                                        {agentState.dispatch_result.invites_sent} email invitation
                                        {agentState.dispatch_result.invites_sent !== 1 ? 's' : ''} sent
                                    </p>
                                )}
                            </div>
                        </div>
                        {/* Posting link */}
                        <div className="rounded-lg border border-green-500/30 bg-background px-3 py-2">
                            <p className="text-xs text-muted-foreground mb-1.5 font-medium">Shareable posting link</p>
                            <div className="flex items-center gap-2">
                                <code className="flex-1 text-xs text-foreground truncate">
                                    {postingUrl}
                                </code>
                                <Button
                                    id="copy-posting-url-btn"
                                    size="sm"
                                    variant="outline"
                                    className="h-7 shrink-0 rounded-lg text-xs gap-1.5"
                                    onClick={() => {
                                        navigator.clipboard.writeText(postingUrl);
                                        setCopied(true);
                                        setTimeout(() => setCopied(false), 2000);
                                    }}
                                >
                                    {copied ? <CheckCircle className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
                                    {copied ? 'Copied' : 'Copy'}
                                </Button>
                                <Button
                                    id="open-posting-url-btn"
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 shrink-0 rounded-lg text-xs"
                                    asChild
                                >
                                    <a href={postingUrl} target="_blank" rel="noreferrer">
                                        <ExternalLink className="h-3.5 w-3.5" />
                                    </a>
                                </Button>
                            </div>
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Template: <strong>{agentState.parsed?.template_name}</strong>
                        </p>
                    </CardContent>
                </Card>
            )}

            {/* Parsed summary chip */}
            {agentState?.parsed && !isDone && (
                <Card className="border-primary/30 bg-primary/5">
                    <CardHeader className="pb-2 pt-3">
                        <CardTitle className="text-sm">Extracted So Far</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-1 text-sm">
                        <p><span className="font-medium">Template:</span> {agentState.parsed.template_name}</p>
                        {agentState.parsed.job_requirement_text && (
                            <p>
                                <span className="font-medium">Job requirements:</span>{' '}
                                {agentState.parsed.job_requirement_text.slice(0, 140)}
                                {agentState.parsed.job_requirement_text.length > 140 ? '...' : ''}
                            </p>
                        )}
                        <p><span className="font-medium">Docs:</span> {agentState.parsed.required_docs.join(', ')}</p>
                        {agentState.parsed.emails.length > 0 && (
                            <p>
                                <span className="font-medium">Emails ({agentState.parsed.emails.length}):</span>{' '}
                                {agentState.parsed.emails.slice(0, 3).join(', ')}
                                {agentState.parsed.emails.length > 3 ? ` +${agentState.parsed.emails.length - 3} more` : ''}
                            </p>
                        )}
                    </CardContent>
                </Card>
            )}

            {/* Chat window */}
            <Card className="flex flex-col">
                <CardContent className="flex max-h-[460px] flex-col gap-3 overflow-y-auto p-4 pt-4">
                    {messages.map((msg) => {
                        const isFile = msg.displayContent?.startsWith('__FILE__:');
                        const fileName = isFile ? msg.displayContent!.replace('__FILE__:', '') : null;
                        return (
                            <div
                                key={msg.id}
                                className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
                            >
                                <div
                                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${msg.role === 'user'
                                        ? 'bg-primary text-primary-foreground'
                                        : 'border border-border bg-muted text-muted-foreground'
                                        }`}
                                >
                                    {msg.role === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                                </div>
                                {isFile ? (
                                    <div className="flex items-center gap-3 rounded-2xl rounded-tr-sm bg-primary/20 border border-primary/30 px-4 py-3 text-sm max-w-[80%]">
                                        <FileText className="h-5 w-5 shrink-0 text-primary" />
                                        <div>
                                            <p className="font-semibold text-foreground text-sm">{fileName}</p>
                                            <p className="text-xs text-muted-foreground mt-0.5">File uploaded · content extracted</p>
                                        </div>
                                    </div>
                                ) : (
                                    <div
                                        className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${msg.role === 'user'
                                            ? 'rounded-tr-sm bg-primary text-primary-foreground whitespace-pre-wrap'
                                            : 'rounded-tl-sm border border-border bg-muted/40 text-foreground whitespace-pre-wrap'
                                            }`}
                                    >
                                        {msg.content}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                    {loading && (
                        <div className="flex gap-3 flex-row">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground">
                                <Bot className="h-4 w-4" />
                            </div>
                            <div className="rounded-2xl rounded-tl-sm border border-border bg-muted/40 px-4 py-3">
                                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                            </div>
                        </div>
                    )}
                    <div ref={bottomRef} />
                </CardContent>

                {/* Input bar */}
                {!isDone && (
                    <div className="border-t bg-muted/20 p-4">
                        <div className="flex flex-col overflow-hidden rounded-2xl border border-input bg-background shadow-sm focus-within:ring-1 focus-within:ring-primary">
                            <Textarea
                                placeholder="Paste requirements or upload a file (PDF, DOCX, XLSX, CSV, TXT)..."
                                className="min-h-[72px] w-full resize-none border-0 bg-transparent p-4 text-sm focus-visible:ring-0 focus-visible:ring-offset-0 shadow-none"
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && !e.shiftKey) {
                                        e.preventDefault();
                                        sendMessage(input);
                                    }
                                }}
                                disabled={loading}
                            />
                            <div className="flex items-center justify-between bg-transparent p-2 pt-0">
                                <div>
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        className="h-8 gap-2 rounded-xl text-muted-foreground hover:text-foreground"
                                        onClick={() => fileRef.current?.click()}
                                        disabled={loading}
                                        title="Upload PDF"
                                        type="button"
                                    >
                                        <Upload className="h-4 w-4" />
                                        <span>Upload File</span>
                                    </Button>
                                    <input
                                        ref={fileRef}
                                        type="file"
                                        accept=".pdf,.docx,.xlsx,.xls,.csv,.txt"
                                        className="hidden"
                                        onChange={handleFileUpload}
                                    />
                                </div>
                                <Button
                                    size="sm"
                                    className="h-8 gap-1.5 rounded-xl px-3"
                                    onClick={() => sendMessage(input)}
                                    disabled={loading || !input.trim()}
                                    type="button"
                                >
                                    <span>Send</span>
                                    <Send className="h-3.5 w-3.5" />
                                </Button>
                            </div>
                        </div>
                        <div className="mt-2 flex items-center justify-between px-1 text-xs text-muted-foreground">
                            <span>Shift + Enter for new line</span>
                            <span>Supports PDF, DOCX, XLSX, CSV, TXT</span>
                        </div>
                    </div>
                )}
            </Card>
        </div>
    );
}