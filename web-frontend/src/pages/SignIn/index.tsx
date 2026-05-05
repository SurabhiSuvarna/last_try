import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAccount, useConnect, useSignMessage, useDisconnect } from "wagmi";
import AuthCard from "@/components/auth/AuthCard";
import AuthLayout from "@/components/auth/AuthLayout";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { connectWeb3AuthWallet } from "@/lib/web3auth";
import { Wallet } from "lucide-react";

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(message)), timeoutMs);
    promise
      .then((value) => {
        window.clearTimeout(timer);
        resolve(value);
      })
      .catch((error) => {
        window.clearTimeout(timer);
        reject(error);
      });
  });
}

export default function SignInPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { connectors, connectAsync } = useConnect();
  const { signMessageAsync } = useSignMessage();
  const { address, connector: activeConnector } = useAccount();
  const { disconnectAsync } = useDisconnect();
  const { signInWithWallet, loading, error, clearError } = useAuth();

  const [localError, setLocalError] = useState<string | null>(null);
  const [loadingWeb3Auth, setLoadingWeb3Auth] = useState(false);
  const [loadingMetaMask, setLoadingMetaMask] = useState(false);
  const [showMetaMask, setShowMetaMask] = useState(false);
  const [hasConsented, setHasConsented] = useState(false);

  const redirectTo = (location.state as { from?: string } | null)?.from || "/dashboard";

  const handleWeb3AuthSignIn = async () => {
    clearError();
    setLocalError(null);
    if (!hasConsented) {
      setLocalError("Please accept consent to continue.");
      return;
    }
    setLoadingWeb3Auth(true);

    try {
      const { walletAddress, signMessage, email: embeddedEmail } = await withTimeout(
        connectWeb3AuthWallet(),
        45_000,
        "Web3Auth sign-in timed out. Please retry and complete the popup flow.",
      );

      if (!walletAddress) {
        setLocalError("No wallet address received from Web3Auth.");
        return;
      }

      const success = await withTimeout(
        signInWithWallet({
          walletAddress,
          signMessage,
          email: embeddedEmail,
          authMethod: "embedded",
          consentAccepted: hasConsented,
        }),
        45_000,
        "Authentication timed out. Please retry.",
      );
      if (success) navigate(redirectTo, { replace: true });
    } catch (connectError) {
      setLocalError(
        connectError instanceof Error ? connectError.message : "Failed to connect with Web3Auth.",
      );
    } finally {
      setLoadingWeb3Auth(false);
    }
  };

  const handleMetaMaskSignIn = async () => {
    clearError();
    setLocalError(null);
    if (!hasConsented) {
      setLocalError("Please accept consent to continue.");
      return;
    }
    setLoadingMetaMask(true);

    const metaMaskConnector = connectors.find(
      (c) => c.id.toLowerCase().includes("metamask") || c.id === "injected",
    );

    if (!metaMaskConnector) {
      setLocalError("No wallet extension found. Please install MetaMask.");
      setLoadingMetaMask(false);
      return;
    }

    try {
      let walletAddress = "";
      if (activeConnector) {
        await withTimeout(
          disconnectAsync(),
          10_000,
          "Previous wallet disconnect timed out. Please retry.",
        ).catch(() => undefined);
      }

      const connection = await withTimeout(
        connectAsync({ connector: metaMaskConnector }),
        60_000,
        "MetaMask connection timed out. Open MetaMask and approve the request, then retry.",
      );
      walletAddress = connection.accounts[0] || "";

      if (!walletAddress) {
        setLocalError("No wallet address received.");
        return;
      }

      const success = await withTimeout(
        signInWithWallet({
          walletAddress,
          signMessage: (message) =>
            signMessageAsync({ account: walletAddress as `0x${string}`, message }),
          authMethod: "external",
          consentAccepted: hasConsented,
        }),
        60_000,
        "Wallet sign-in timed out. Confirm the signature prompt in MetaMask and retry.",
      );

      if (success) navigate(redirectTo, { replace: true });
    } catch (connectError) {
      setLocalError(
        connectError instanceof Error ? connectError.message : "Failed to connect with MetaMask.",
      );
    } finally {
      setLoadingMetaMask(false);
    }
  };

  const displayError = localError || error;
  const isLoading = loading || loadingWeb3Auth || loadingMetaMask;

  return (
    <AuthLayout>
      <AuthCard
        title="Sign In"
        description="Access your dashboard and certificate workflows."
      >
        <div className="space-y-3">
          <label className="flex items-start gap-2 rounded-md border border-border/70 bg-muted/30 p-2.5 text-xs text-muted-foreground">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4"
              checked={hasConsented}
              onChange={(event) => setHasConsented(event.target.checked)}
              disabled={isLoading}
            />
            <span>
              I consent to Certisure authentication processing (DPDP) and accept the{" "}
              <Link to="/terms" className="text-primary hover:underline">
                Terms
              </Link>{" "}
              and{" "}
              <Link to="/privacy" className="text-primary hover:underline">
                Privacy Policy
              </Link>
              .
            </span>
          </label>

          {/* Primary CTA — Web3Auth embedded wallet (no external wallet required) */}
          <Button
            className="w-full h-11 text-sm font-medium"
            onClick={() => void handleWeb3AuthSignIn()}
            disabled={isLoading || !hasConsented}
          >
            {loadingWeb3Auth ? "Opening sign-in…" : "Continue with Google / Email / SMS"}
          </Button>

          <p className="text-center text-xs text-muted-foreground px-2">
            No wallet browser extension required — sign in with your existing Google, Apple, or
            email account and we&apos;ll create a secure embedded wallet for you.
          </p>

          {/* Divider */}
          <div className="relative my-2">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">Or</span>
            </div>
          </div>

          {/* Secondary — MetaMask / external wallet */}
          {!showMetaMask ? (
            <button
              type="button"
              className="w-full text-xs text-muted-foreground hover:text-foreground flex items-center justify-center gap-1.5 py-1 transition-colors"
              onClick={() => setShowMetaMask(true)}
              disabled={isLoading || !hasConsented}
            >
              <Wallet className="h-3.5 w-3.5" />
              Already have a wallet? Sign in with MetaMask
            </button>
          ) : (
            <Button
              className="w-full h-10 bg-[#F6851B] hover:bg-[#E2761B] text-white text-sm"
              type="button"
              onClick={() => void handleMetaMaskSignIn()}
              disabled={isLoading || !hasConsented}
            >
              {loadingMetaMask ? "Connecting…" : "Sign In with MetaMask"}
            </Button>
          )}

          {displayError && (
            <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {displayError}
            </p>
          )}
        </div>
      </AuthCard>
    </AuthLayout>
  );
}