import { create } from "zustand";
import { normalizeRole, type AppRole } from "@/types/roles";
import type { SessionUser } from "@/types/session";
import { authApi } from "@/services/auth.api";

type AuthStore = {
  token: string | null;
  user: SessionUser | null;
  isHydrated: boolean;
  hydrate: () => Promise<void>;
  setSession: (token: string, user: SessionUser) => void;
  clearSession: () => void;
  hasRole: (roles: AppRole[]) => boolean;
  getRole: () => AppRole | null;
};

function normalizeSessionUser(user: SessionUser): SessionUser | null {
  const normalizedRole = normalizeRole(user.role);
  if (!normalizedRole) {
    return null;
  }

  return {
    ...user,
    appRole: normalizedRole,
  };
}

export const useAuthStore = create<AuthStore>((set, get) => ({
  token: null,
  user: null,
  isHydrated: false,
  hydrate: async () => {
    const snapshot = authApi.readSession();

    if (!snapshot.token) {
      authApi.clearSession();
      set({ token: null, user: null, isHydrated: true });
      return;
    }

    const snapshotUser = snapshot.user ? normalizeSessionUser(snapshot.user) : null;

    if (snapshot.token && snapshotUser) {
      set({
        token: snapshot.token,
        user: snapshotUser,
        isHydrated: true,
      });
      return;
    }

    authApi.clearSession();
    set({ token: null, user: null, isHydrated: true });
  },
  setSession: (token, user) => {
    const normalizedUser = normalizeSessionUser(user);
    if (!normalizedUser) {
      throw new Error("Invalid role returned by backend. Please contact support.");
    }

    authApi.persistSession(token, normalizedUser);
    set({ token, user: normalizedUser });
  },
  clearSession: () => {
    authApi.clearSession();
    set({ token: null, user: null });
  },
  hasRole: (roles) => {
    const currentRole = get().getRole();
    if (!currentRole) {
      return false;
    }

    return roles.includes(currentRole);
  },
  getRole: () => {
    const role = get().user?.role;
    if (!role) {
      return null;
    }

    return normalizeRole(role);
  },
}));