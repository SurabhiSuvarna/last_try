import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4">
      <div className="mb-2 flex items-center gap-2 text-destructive">
        <AlertCircle className="h-4 w-4" />
        <p className="font-medium">Something went wrong</p>
      </div>
      <p className="mb-3 text-sm text-muted-foreground">{message}</p>
      {onRetry ? (
        <Button variant="destructive" size="sm" onClick={onRetry}>
          Retry
        </Button>
      ) : null}
    </div>
  );
}
