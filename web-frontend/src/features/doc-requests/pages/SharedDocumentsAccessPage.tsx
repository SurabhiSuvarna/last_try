import { FormEvent, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AlertCircle, ExternalLink, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { PublicShareSessionAccess, docRequestApi } from '@/services/docRequest.api';

function toErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Unknown error';
}

export default function SharedDocumentsAccessPage() {
    const { token } = useParams<{ token: string }>();
    const [accessKey, setAccessKey] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [session, setSession] = useState<PublicShareSessionAccess | null>(null);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (!token) {
            setError('Invalid share link.');
            return;
        }
        if (!accessKey.trim()) {
            setError('Access key is required.');
            return;
        }

        setLoading(true);
        setError(null);

        try {
            const data = await docRequestApi.accessShareSession(token, accessKey.trim());
            setSession(data);
        } catch (err: unknown) {
            setError(toErrorMessage(err));
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="mx-auto max-w-3xl space-y-5 px-4 py-6">
            <Card>
                <CardHeader>
                    <CardTitle className="text-lg">Shared Documents Access</CardTitle>
                    <CardDescription>
                        Enter the access key provided by the sender to unlock this temporary share session.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form className="space-y-3" onSubmit={handleSubmit}>
                        <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground" htmlFor="access-key">
                            Access Key
                        </label>
                        <Input
                            id="access-key"
                            value={accessKey}
                            onChange={(event) => setAccessKey(event.target.value)}
                            placeholder="Paste access key"
                            autoComplete="off"
                        />
                        <Button type="submit" disabled={loading}>
                            {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Unlocking...</> : <><KeyRound className="mr-2 h-4 w-4" />Unlock Session</>}
                        </Button>
                    </form>
                </CardContent>
            </Card>

            {error && (
                <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    {error}
                </div>
            )}

            {session && (
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">{session.template_name}</CardTitle>
                        <CardDescription>
                            Shared by {session.shared_by_email} · Expires {new Date(session.expires_at).toLocaleString()}
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-2">
                            <div className="flex items-center gap-2">
                                <ShieldCheck className="h-4 w-4 text-primary" />
                                <p className="text-sm font-medium">Blockchain Proof</p>
                                {session.proof.tx_hash ? (
                                    <Badge className="bg-green-500/15 text-green-700">Recorded</Badge>
                                ) : (
                                    <Badge variant="outline">Pending</Badge>
                                )}
                            </div>
                            <p className="break-all text-xs text-muted-foreground">
                                Commitment: {session.proof.commitment_hash}
                            </p>
                            {session.proof.tx_hash && (
                                <p className="break-all text-xs text-muted-foreground">
                                    Tx: {session.proof.tx_hash}
                                </p>
                            )}
                        </div>

                        <div className="space-y-2">
                            <p className="text-sm font-medium">Shared Documents</p>
                            <div className="space-y-2">
                                {session.documents.map((doc) => (
                                    <div key={`${doc.item_id}:${doc.asset_id}`} className="flex items-center justify-between rounded-lg border px-3 py-2">
                                        <div>
                                            <p className="text-sm font-medium">{doc.doc_type}</p>
                                            <p className="text-xs text-muted-foreground">Asset: {doc.asset_id.slice(0, 8)}...</p>
                                        </div>
                                        <Button size="sm" variant="outline" asChild>
                                            <a href={doc.share_link} target="_blank" rel="noreferrer">
                                                Open <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                                            </a>
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
