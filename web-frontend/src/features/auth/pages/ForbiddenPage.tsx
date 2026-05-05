import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ForbiddenPage() {
  return (
    <div className="mx-auto mt-16 max-w-md rounded-xl border border-border bg-card p-8 text-center">
      <Lock className="mx-auto mb-3 h-6 w-6 text-muted-foreground" />
      <h1 className="mb-2 text-xl font-semibold">Access Denied</h1>
      <p className="mb-5 text-sm text-muted-foreground">
        You do not have permission to view this route.
      </p>
      <Button asChild>
        <Link to="/dashboard">Back to dashboard</Link>
      </Button>
    </div>
  );
}
