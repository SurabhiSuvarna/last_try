import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { API_BASE_URL } from "@/lib/apiConfig";

async function getAiSummary(params: { email?: string; wallet?: string }) {
  const qs = new URLSearchParams(
    Object.fromEntries(Object.entries(params).filter(([, v]) => v)) as Record<string, string>
  ).toString();
  const res = await fetch(`${API_BASE_URL}/ai/summary?${qs}`);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

async function generateAiSummary(params: { email?: string; wallet?: string }) {
  const res = await fetch(`${API_BASE_URL}/ai/summary/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

async function saveAiSummary(params: { email?: string; wallet_address?: string; summary: string }) {
  const res = await fetch(`${API_BASE_URL}/ai/summary`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

interface AiInsightsPanelProps {
  open: boolean;
  onClose: () => void;
  email?: string;
  walletAddress?: string;
}

export function AiInsightsPanel({ open, onClose, email, walletAddress }: AiInsightsPanelProps) {
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState("");
  const [typed, setTyped] = useState("");
  const [editing, setEditing] = useState(false);
  const [edited, setEdited] = useState("");

  useEffect(() => {
    if (!open) return;

    // ── Debug: confirm what values arrive ──────────────────────────────────
    console.log("[AiPanel] open:", open, "email:", email, "wallet:", walletAddress);

    if (!email && !walletAddress) {
      setSummary("No identity found. Please connect wallet or login.");
      return;
    }

    setLoading(true);
    setEditing(false);
    setEdited("");
    setSummary("");
    setTyped("");

    (async () => {
      try {
        // ── Step 1: check for a cached summary ──────────────────────────────
        const existing = await getAiSummary({ email, wallet: walletAddress });
        const existingText: string = existing?.summary ?? "";

        if (existingText.trim()) {
          console.log("[AiPanel] Using cached summary");
          setSummary(existingText);
        } else {
          // ── Step 2: generate fresh summary ────────────────────────────────
          console.log("[AiPanel] No cache — generating fresh summary");
          const generated = await generateAiSummary({ email, wallet: walletAddress });
          const generatedText: string = generated?.summary ?? "";
          console.log("[AiPanel] Generated summary:", generatedText.slice(0, 80));
          setSummary(generatedText || "No summary generated.");
        }
      } catch (e: any) {
        console.error("[AiPanel] Error:", e);
        setSummary(e?.message ?? "Failed to load AI insights.");
      } finally {
        setLoading(false);
      }
    })();
  }, [open, email, walletAddress]); // ✅ re-runs whenever identity changes

  // Typewriter effect
  useEffect(() => {
    if (!open || loading || !summary) return;
    setTyped("");
    let i = 0;
    const iv = setInterval(() => {
      i++;
      setTyped(summary.slice(0, i));
      if (i >= summary.length) clearInterval(iv);
    }, 12);
    return () => clearInterval(iv);
  }, [open, loading, summary]);

  const handleSave = async () => {
    try {
      await saveAiSummary({ email, wallet_address: walletAddress, summary: edited });
      setSummary(edited);
      setEditing(false);
      toast.success("AI insight updated");
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to save AI insight");
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="absolute right-0 top-0 h-full w-full max-w-[40rem] bg-background border-l border-border p-6 overflow-y-auto shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <span className="text-base font-semibold">AI Insights</span>
          <div className="flex items-center gap-2">
            {!loading && (
              <>
                {!editing ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditing(true);
                      setEdited(summary);
                    }}
                  >
                    Edit
                  </Button>
                ) : (
                  <>
                    <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
                      Cancel
                    </Button>
                    <Button size="sm" onClick={handleSave}>
                      Save
                    </Button>
                  </>
                )}
              </>
            )}
            <Button variant="ghost" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>

        {loading ? (
          <p className="text-sm text-muted-foreground animate-pulse">Generating summary…</p>
        ) : editing ? (
          <Textarea
            value={edited}
            onChange={(e) => setEdited(e.target.value)}
            className="min-h-[12rem]"
          />
        ) : (
          <div className="text-sm whitespace-pre-wrap leading-relaxed">{typed}</div>
        )}
      </div>
    </div>
  );
}