import { requestJson } from "@/api/http";
import {
  clearSessionSnapshot,
  persistSessionSnapshot,
  readSessionSnapshot,
} from "@/services/sessionStorage";
import type { SessionSnapshot, SessionUser } from "@/types/session";

export type AuthResponse = {
  token: string;
  user: SessionUser;
  requires_profile_setup?: boolean;
};

export type SessionResponse = {
  authenticated: true;
  session_version: number;
  user: SessionUser;
};

export type OtpRequestResponse = {
  message: string;
  expires_in_seconds: number;
  otp_debug?: string;
};

export type WalletProfile = {
  full_name?: string;
  email?: string;
  phone_number?: string;
  role?: "OWNER" | "ISSUER" | "VERIFIER" | "ORGANIZATION";
};

export type WalletAuthMethod = "embedded" | "external";

export type ConsentPayload = {
  consent_version: string;
  consent_hash: string;
};

export type WalletNonceResponse = {
  challenge_id: string;
  nonce: string;
  message: string;
  expires_at: string;
};

export const authApi = {
  requestEmailOtp(email: string, role?: "OWNER" | "ISSUER" | "VERIFIER" | "ORGANIZATION") {
    return requestJson<OtpRequestResponse>("/auth/email/request-otp", {
      method: "POST",
      body: JSON.stringify({ email, role }),
      includeAuth: false,
    });
  },

  verifyEmailOtp(email: string, otp: string, role?: "OWNER" | "ISSUER" | "VERIFIER" | "ORGANIZATION") {
    return requestJson<AuthResponse>("/auth/email/verify-otp", {
      method: "POST",
      body: JSON.stringify({ email, otp, role }),
      includeAuth: false,
    });
  },

  getSession() {
    return requestJson<SessionResponse>("/auth/session", {
      method: "GET",
    });
  },

  requestWalletNonce(walletAddress: string, authMethod: WalletAuthMethod, profile?: WalletProfile) {
    return requestJson<WalletNonceResponse>("/auth/wallet/nonce", {
      method: "POST",
      body: JSON.stringify({
        wallet_address: walletAddress,
        auth_method: authMethod,
        full_name: profile?.full_name,
        email: profile?.email,
        phone_number: profile?.phone_number,
        role: profile?.role,
      }),
      includeAuth: false,
      timeoutMs: 90_000,
    });
  },

  verifyWalletSignature(
    walletAddress: string,
    signature: string,
    authMethod: WalletAuthMethod,
    consent: ConsentPayload,
    challengeId?: string,
    profile?: WalletProfile,
  ) {
    return requestJson<AuthResponse>("/auth/wallet/login", {
      method: "POST",
      body: JSON.stringify({
        wallet_address: walletAddress,
        signature,
        challenge_id: challengeId,
        auth_method: authMethod,
        consent_version: consent.consent_version,
        consent_hash: consent.consent_hash,
        full_name: profile?.full_name,
        email: profile?.email,
        phone_number: profile?.phone_number,
        role: profile?.role,
      }),
      includeAuth: false,
      timeoutMs: 90_000,
    });
  },

  updateProfile(payload: { full_name?: string; email?: string; phone_number?: string }) {
    return requestJson<{ user: SessionUser }>("/auth/profile", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  deleteAccount() {
    return requestJson<{ success: boolean }>("/auth/profile", {
      method: "DELETE",
    });
  },

  persistSession(token: string, user: SessionUser) {
    persistSessionSnapshot(token, user);
  },

  readSession(): SessionSnapshot {
    return readSessionSnapshot();
  },

  clearSession() {
    clearSessionSnapshot();
  },

  async logoutServer() {
    return requestJson<{ success: boolean }>("/auth/logout", {
      method: "POST",
    });
  },

  logout() {
    clearSessionSnapshot();
  },
};
