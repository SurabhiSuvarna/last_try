import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Loader2, User, ChevronDown, ChevronUp } from "lucide-react";
import { API_BASE_URL } from "@/lib/apiConfig";
import { useAuthStore } from "@/store/auth-store";

interface UserInsight {
  email: string;
  full_name: string | null;
  summary: string | null;
  status: "available" | "not_generated";
}

interface OrgAiInsightsPanelProps {
  open: boolean;
  onClose: () => void;
}

export function OrgAiInsightsPanel({ open, onClose }: OrgAiInsightsPanelProps) {
  const user = useAuthStore((state) => state.user);
  const [loading, setLoading] = useState(false);
  const [insights, setInsights] = useState<UserInsight[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const orgUserId = (user as any)?.user_id;
    if (!orgUserId) {
      setError("User ID not found. Please re-login.");
      return;
    }

    setLoading(true);
    setError(null);
    setInsights([]);

    fetch(`${API_BASE_URL}/ai/summary/org-insights?org_user_id=${encodeURIComponent(orgUserId)}`)
      .then((r) => r.json())
      .then((data) => setInsights(Array.isArray(data) ? data : []))
      .catch((e) => setError(e?.message || "Failed to load insights"))
      .finally(() => setLoading(false));
  }, [open, user]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="absolute right-0 top-0 h-full w-full max-w-[44rem] bg-background border-l border-border p-6 overflow-y-auto shadow-xl">
        <div className="flex items-center justify-between mb-6">
          <div>
            <span className="text-base font-semibold">Organization AI Insights</span>
            <p className="text-xs text-muted-foreground mt-0.5">
              AI-generated profiles of users connected to your organization
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
        </div>

        {loading && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading insights…
          </div>
        )}

        {error && <p className="text-sm text-destructive">{error}</p>}

        {!loading && !error && insights.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No connected users found. Users who send you certificate or verification requests will appear here.
          </p>
        )}

        {!loading && insights.length > 0 && (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">{insights.length} connected user{insights.length !== 1 ? "s" : ""}</p>
            {insights.map((insight) => (
              <div key={insight.email} className="rounded-lg border border-border bg-card">
                <button
                  className="w-full flex items-center justify-between p-4 text-left"
                  onClick={() => setExpanded(expanded === insight.email ? null : insight.email)}
                >
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <User className="h-4 w-4 text-primary" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">{insight.full_name || insight.email}</p>
                      {insight.full_name && (
                        <p className="text-xs text-muted-foreground">{insight.email}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`text-xs px-2 py-0.5 rounded-full border ${
                      insight.status === "available"
                        ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                        : "bg-muted text-muted-foreground border-border"
                    }`}>
                      {insight.status === "available" ? "Profile ready" : "No profile yet"}
                    </span>
                    {expanded === insight.email
                      ? <ChevronUp className="h-4 w-4 text-muted-foreground" />
                      : <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    }
                  </div>
                </button>

                {expanded === insight.email && (
                  <div className="px-4 pb-4 border-t border-border pt-3">
                    {insight.summary ? (
                      <p className="text-sm whitespace-pre-wrap leading-relaxed text-muted-foreground">
                        {insight.summary}
                      </p>
                    ) : (
                      <p className="text-sm text-muted-foreground italic">
                        This user hasn't generated an AI profile yet. They need to click "AI Insights" from their dashboard first.
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}