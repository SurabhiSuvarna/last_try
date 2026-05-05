import { Navigate, Outlet } from "react-router-dom";
import type { AppRole } from "@/types/roles";
import { useAuthSession } from "@/features/auth/hooks/useAuthSession";

interface RoleGuardProps {
  roles: AppRole[];
}

export default function RoleGuard({ roles }: RoleGuardProps) {
  const { role } = useAuthSession();

  if (!role || !roles.includes(role)) {
    return <Navigate to="/forbidden" replace />;
  }

  return <Outlet />;
}
