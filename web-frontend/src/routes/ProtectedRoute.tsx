import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuthSession } from "@/features/auth/hooks/useAuthSession";

export default function ProtectedRoute() {
  const location = useLocation();
  const { isHydrated, isAuthenticated } = useAuthSession();

  if (!isHydrated) {
    return <div className="p-6 text-sm text-muted-foreground">Loading session...</div>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/signin" replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
}
