import { useEffect, useState } from 'react';
import { useParams, Navigate } from 'react-router-dom';
import { Loader2, AlertCircle } from 'lucide-react';
import { certificatesApi } from '@/api/certificates';

/**
 * Thin resolver page: takes an asset_id from the URL,
 * fetches its share token via the backend, and redirects
 * to the existing certificate viewer at /certificates/:shareToken.
 */
export default function DocumentViewerPage() {
    const { assetId } = useParams<{ assetId: string }>();
    const [shareToken, setShareToken] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!assetId) {
            setError('No asset ID provided');
            return;
        }

        certificatesApi
            .generateShareLink(assetId)
            .then((res) => setShareToken(res.share_token))
            .catch((e) => setError(e.message ?? 'Failed to retrieve document'));
    }, [assetId]);

    if (shareToken) {
        return <Navigate to={`/certificates/${encodeURIComponent(shareToken)}`} replace />;
    }

    if (error) {
        return (
            <div className="flex min-h-[60vh] items-center justify-center">
                <div className="flex items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-5 py-4 text-sm text-destructive">
                    <AlertCircle className="h-5 w-5 shrink-0" />
                    {error}
                </div>
            </div>
        );
    }

    return (
        <div className="flex min-h-[60vh] items-center justify-center">
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" />
                Loading document…
            </div>
        </div>
    );
}
