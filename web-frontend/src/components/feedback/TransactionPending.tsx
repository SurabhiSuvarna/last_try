import { Loader2 } from "lucide-react";

interface TransactionPendingProps {
  label?: string;
}

export function TransactionPending({ label = "Transaction pending confirmation..." }: TransactionPendingProps) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-pending/40 bg-pending/10 p-3 text-xs">
      <Loader2 className="h-4 w-4 animate-spin text-pending" />
      <span>{label}</span>
    </div>
  );
}
