import { Loader2 } from "lucide-react";

type LoaderProps = {
  label?: string;
  className?: string;
};

export function Loader({ label = "Loading...", className }: LoaderProps) {
  return (
    <div className={["flex items-center gap-2 text-sm text-muted-foreground", className].join(" ")}>
      <Loader2 className="h-4 w-4 animate-spin" />
      <span>{label}</span>
    </div>
  );
}
