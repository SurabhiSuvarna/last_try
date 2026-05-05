import { useCallback, useState } from "react";
import { connectWeb3AuthWallet, disconnectWeb3Auth } from "@/lib/web3auth";
import { useAuth } from "@/hooks/useAuth";

type Web3AuthConnectStatus =
    | "idle"
    | "opening-modal"
    | "authenticating"
    | "success"
    | "error";

/**
 * Provides a single `connect()` function that:
 *   1. Opens the Web3Auth modal (social login / external wallet)
 *   2. Retrieves the wallet address & signMessage capability
 *   3. Authenticates the wallet against the Certisure backend
 *
 * Use this hook in any component that needs a "Connect with Web3Auth" button.
 */
export function useWeb3AuthConnect() {
    const { signInWithWallet, loading: authLoading, error: authError } = useAuth();
    const [status, setStatus] = useState<Web3AuthConnectStatus>("idle");
    const [error, setError] = useState<string | null>(null);

    const connect = useCallback(async (consentAccepted: boolean) => {
        setError(null);
        setStatus("opening-modal");

        try {
            const { walletAddress, signMessage, email } = await connectWeb3AuthWallet();
            setStatus("authenticating");
            const success = await signInWithWallet({
                walletAddress,
                signMessage,
                email,
                authMethod: "embedded",
                consentAccepted,
            });

            if (success) {
                setStatus("success");
            } else {
                setStatus("error");
                setError(authError ?? "Authentication failed. Please try again.");
            }
        } catch (err) {
            setStatus("error");
            setError(err instanceof Error ? err.message : "Web3Auth connection failed.");
        }
    }, [signInWithWallet, authError]);

    const disconnect = useCallback(async () => {
        await disconnectWeb3Auth();
        setStatus("idle");
        setError(null);
    }, []);

    return {
        connect,
        disconnect,
        status,
        isLoading: status === "opening-modal" || status === "authenticating" || authLoading,
        isSuccess: status === "success",
        error: error ?? authError,
        clearError: () => setError(null),
    };
}
