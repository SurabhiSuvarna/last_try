import { useEffect, useMemo } from "react";
import { useAuthStore } from "@/store/auth-store";

export function useAuthSession() {
  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);
  const isHydrated = useAuthStore((state) => state.isHydrated);
  const hydrate = useAuthStore((state) => state.hydrate);
  const clearSession = useAuthStore((state) => state.clearSession);

  useEffect(() => {
    if (!isHydrated && !token) {
  void hydrate();
}
  }, [hydrate, isHydrated]);

  const isAuthenticated = useMemo(() => Boolean(token && user), [token, user]);

  return {
    token,
    user,
    role: user?.appRole ?? null,
    isHydrated,
    isAuthenticated,
    logout: clearSession,
  };
}
