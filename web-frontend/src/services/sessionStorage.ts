import type { SessionSnapshot, SessionUser } from "@/types/session";

const TOKEN_KEYS = ["auth_token", "authToken"] as const;
const USER_KEYS = ["auth_user", "user"] as const;

function safeStorage(kind: "local" | "session") {
  if (typeof window === "undefined") {
    return null;
  }

  return kind === "local" ? window.localStorage : window.sessionStorage;
}

function readFirst(keys: readonly string[], storage: Storage | null): string | null {
  if (!storage) {
    return null;
  }

  for (const key of keys) {
    const value = storage.getItem(key);
    if (value) {
      return value;
    }
  }

  return null;
}

function readUser(storage: Storage | null): SessionUser | null {
  const raw = readFirst(USER_KEYS, storage);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as SessionUser;
  } catch {
    return null;
  }
}

export function readSessionSnapshot(): SessionSnapshot {
  const session = safeStorage("session");
  const local = safeStorage("local");

  const token = readFirst(TOKEN_KEYS, session) ?? readFirst(TOKEN_KEYS, local);
  const user = readUser(session) ?? readUser(local);

  return { token, user };
}

export function persistSessionSnapshot(token: string, user: SessionUser): void {
  const session = safeStorage("local");  // ← saves to localStorage now
  if (!session) {
    return;
  }

  const serializedUser = JSON.stringify(user);

  for (const key of TOKEN_KEYS) {
    session.setItem(key, token);
  }

  for (const key of USER_KEYS) {
    session.setItem(key, serializedUser);
  }
}

export function clearSessionSnapshot(): void {
  const stores = [safeStorage("session"), safeStorage("local")];

  for (const storage of stores) {
    if (!storage) {
      continue;
    }

    for (const key of TOKEN_KEYS) {
      storage.removeItem(key);
    }

    for (const key of USER_KEYS) {
      storage.removeItem(key);
    }
  }
}

export function getAuthTokenFromStorage(): string | null {
  const session = safeStorage("session");
  const local = safeStorage("local");

  const token = readFirst(TOKEN_KEYS, session) ?? readFirst(TOKEN_KEYS, local);

  // Debug - remove after fix
  console.log('[sessionStorage] session keys:', TOKEN_KEYS.map(k => session?.getItem(k)));
  console.log('[sessionStorage] local keys:', TOKEN_KEYS.map(k => local?.getItem(k)));
  console.log('[sessionStorage] resolved token:', token?.slice(0, 20) ?? null);

  return token;
}