import { useCallback, useState } from "react";
import { authApi } from "@/services/auth.api";
import { authenticateWithWallet } from "@/services/wallet-auth";
import { useAuthStore } from "@/store/auth.store";
import { useWalletStore } from "@/store/wallet-store";
import { disconnectWeb3Auth } from "@/lib/web3auth";
import { disconnect as wagmiDisconnect, getConnections } from "@wagmi/core";
import { config as wagmiConfig } from "@/lib/wagmi";
import type { WalletAuthMethod } from "@/services/auth.api";
import {
  validateEmail,
  validateName,
  validateOtp,
} from "@/utils/validators";
import { buildConsentPayload } from "@/features/auth/utils/consent";

type SignupRole = "OWNER" | "ISSUER" | "VERIFIER" | "ORGANIZATION";

function toErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "Authentication failed. Please try again.";
}

export function useAuth() {
  const setSession = useAuthStore((state) => state.setSession);
  const clearSession = useAuthStore((state) => state.clearSession);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearClientAuthState = useCallback(async () => {
    authApi.logout();
    clearSession();

    // Reset the internal wallet store so the next login starts cleanly.
    useWalletStore.getState().reset();

    // Disconnect any active wagmi connectors (MetaMask, injected wallets)
    // so the sign-in page doesn't reuse a stale connection.
    try {
      const connections = getConnections(wagmiConfig);
      await Promise.all(
        connections.map((conn) => wagmiDisconnect(wagmiConfig, { connector: conn.connector })),
      );
    } catch {
      // Non-fatal — wagmi state may already be empty.
    }

    await disconnectWeb3Auth();
  }, [clearSession]);

  const requestOtp = useCallback(async (payload: { email: string; role?: "OWNER" | "ISSUER" | "VERIFIER" | "ORGANIZATION" }) => {
    const emailError = validateEmail(payload.email);
    if (emailError) {
      setError(emailError);
      return { success: false as const };
    }

    setLoading(true);
    setError(null);

    try {
      const response = await authApi.requestEmailOtp(
        payload.email.trim().toLowerCase(),
        payload.role,
      );
      return {
        success: true as const,
        otpDebug: response.otp_debug || "",
      };
    } catch (authError) {
      setError(toErrorMessage(authError));
      return { success: false as const };
    } finally {
      setLoading(false);
    }
  }, []);

  const signInWithOtp = useCallback(
    async (payload: { email: string; otp: string }) => {
      const emailError = validateEmail(payload.email);
      if (emailError) {
        setError(emailError);
        return false;
      }

      const otpError = validateOtp(payload.otp);
      if (otpError) {
        setError(otpError);
        return false;
      }

      setLoading(true);
      setError(null);

      try {
        const response = await authApi.verifyEmailOtp(
          payload.email.trim().toLowerCase(),
          payload.otp.trim(),
        );
        setSession(response.token, response.user);
        return true;
      } catch (authError) {
        setError(toErrorMessage(authError));
        return false;
      } finally {
        setLoading(false);
      }
    },
    [setSession],
  );

  const signUpWithOtp = useCallback(
    async (payload: { name: string; email: string; otp: string; role: SignupRole }) => {
      const nameError = validateName(payload.name);
      if (nameError) {
        setError(nameError);
        return false;
      }

      const emailError = validateEmail(payload.email);
      if (emailError) {
        setError(emailError);
        return false;
      }

      const otpError = validateOtp(payload.otp);
      if (otpError) {
        setError(otpError);
        return false;
      }

      if (!payload.role) {
        setError("Please select your role to continue.");
        return false;
      }

      setLoading(true);
      setError(null);

      try {
        const response = await authApi.verifyEmailOtp(
          payload.email.trim().toLowerCase(),
          payload.otp.trim(),
          payload.role,
        );
        setSession(response.token, response.user);
        await authApi.updateProfile({ full_name: payload.name.trim() });
        return true;
      } catch (authError) {
        setError(toErrorMessage(authError));
        return false;
      } finally {
        setLoading(false);
      }
    },
    [setSession],
  );

  const signInWithWallet = useCallback(
    async (payload: {
      walletAddress: string;
      signMessage: (message: string) => Promise<string>;
      authMethod: WalletAuthMethod;
      consentAccepted: boolean;
      email?: string;
      role?: "OWNER" | "ISSUER" | "VERIFIER" | "ORGANIZATION";
    }) => {
      if (!payload.consentAccepted) {
        setError("Consent is required to continue.");
        return false;
      }

      const normalizedEmail = payload.email?.trim().toLowerCase();
      if (normalizedEmail) {
        const emailError = validateEmail(normalizedEmail);
        if (emailError) {
          setError(emailError);
          return false;
        }
      }

      setLoading(true);
      setError(null);

      try {
        const consent = await buildConsentPayload();
        const profile: { email?: string; role?: "OWNER" | "ISSUER" | "VERIFIER" | "ORGANIZATION" } = {};
        if (normalizedEmail) profile.email = normalizedEmail;
        if (payload.role) profile.role = payload.role;

        const response = await authenticateWithWallet({
          walletAddress: payload.walletAddress,
          signMessage: payload.signMessage,
          authMethod: payload.authMethod,
          consent,
          profile: Object.keys(profile).length > 0 ? profile : undefined,
        });
        setSession(response.token, response.user);
        return true;
      } catch (authError) {
        setError(toErrorMessage(authError));
        return false;
      } finally {
        setLoading(false);
      }
    },
    [setSession],
  );

  const signUpWithWallet = useCallback(
    async (payload: {
      walletAddress: string;
      signMessage: (message: string) => Promise<string>;
      authMethod: WalletAuthMethod;
      consentAccepted: boolean;
      name: string;
      email: string;
      role: SignupRole;
    }) => {
      if (!payload.consentAccepted) {
        setError("Consent is required to continue.");
        return false;
      }

      const nameError = validateName(payload.name);
      if (nameError) {
        setError(nameError);
        return false;
      }

      const emailError = validateEmail(payload.email);
      if (emailError) {
        setError(emailError);
        return false;
      }

      if (!payload.role) {
        setError("Please select your role to continue.");
        return false;
      }

      setLoading(true);
      setError(null);

      try {
        const consent = await buildConsentPayload();
        const response = await authenticateWithWallet({
          walletAddress: payload.walletAddress,
          signMessage: payload.signMessage,
          authMethod: payload.authMethod,
          consent,
          profile: {
            full_name: payload.name.trim(),
            email: payload.email.trim().toLowerCase(),
            role: payload.role,
          },
        });
        setSession(response.token, response.user);
        return true;
      } catch (authError) {
        setError(toErrorMessage(authError));
        return false;
      } finally {
        setLoading(false);
      }
    },
    [setSession],
  );

  const updateProfile = useCallback(
    async (payload: { full_name?: string }) => {
      setLoading(true);
      setError(null);
      try {
        const response = await authApi.updateProfile(payload);
        // Refresh session with new details if token hasn't changed
        const currentSession = authApi.readSession();
        if (currentSession?.token) {
          setSession(currentSession.token, response.user);
        }
        return true;
      } catch (authError) {
        setError(toErrorMessage(authError));
        return false;
      } finally {
        setLoading(false);
      }
    },
    [setSession]
  );

  const deleteAccount = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await authApi.deleteAccount();
      await clearClientAuthState();
      return true;
    } catch (authError) {
      setError(toErrorMessage(authError));
      return false;
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  const logout = useCallback(async () => {
    try {
      await authApi.logoutServer();
    } catch {
      // Best effort server invalidation; local cleanup still proceeds.
    }

    await clearClientAuthState();
  }, [clearSession]);

  return {
    loading,
    error,
    requestOtp,
    signInWithOtp,
    signUpWithOtp,
    signInWithWallet,
    signUpWithWallet,
    updateProfile,
    deleteAccount,
    logout,
    clearError: () => setError(null),
  };
}