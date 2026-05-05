import { AlertTriangle, CheckCircle2, Loader2, PlugZap, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWalletConnection } from "@/features/wallet/hooks/useWalletConnection";
import { useAuthStore } from "@/store/auth.store";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";

export function WalletStatusBanner() {
  const wallet = useWalletConnection();
  const sessionWallet = useAuthStore((s) => s.user?.wallet_address);
  const { logout } = useAuth();
  const navigate = useNavigate();

  // Check for mismatch between connected wallet and authenticated session
  const isMismatch =
    wallet.status === "connected" &&
    wallet.address &&
    sessionWallet &&
    wallet.address.toLowerCase() !== sessionWallet.toLowerCase();

  if (isMismatch) {
    return (
      <div className="flex items-center justify-between rounded-xl border border-warning/30 bg-warning/10 p-3 text-xs">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-warning" />
          <span>
            Wallet mismatch — connected wallet ({wallet.address!.slice(0, 6)}…
            {wallet.address!.slice(-4)}) differs from your authenticated session. Please
            re-authenticate.
          </span>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            void logout().finally(() => {
              navigate("/signin");
            });
          }}
        >
          Re-authenticate
        </Button>
      </div>
    );
  }

  if (wallet.status === "connected" && wallet.address) {
    return (
      <div className="flex items-center justify-between rounded-xl border border-success/30 bg-success/10 p-3 text-xs">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-success" />
          Wallet connected: {wallet.address.slice(0, 6)}...{wallet.address.slice(-4)}
        </div>
        <span className="text-muted-foreground">Chain: {wallet.chainId}</span>
      </div>
    );
  }

  if (wallet.status === "connecting" || wallet.status === "checking") {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-border bg-card p-3 text-xs">
        <Loader2 className="h-4 w-4 animate-spin" />
        Connecting wallet...
      </div>
    );
  }

  if (!wallet.isInstalled) {
    return (
      <div className="flex items-center justify-between rounded-xl border border-warning/30 bg-warning/10 p-3 text-xs">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-warning" />
          MetaMask not installed.
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => window.open("https://metamask.io/download/", "_blank", "noopener,noreferrer")}
        >
          Install
        </Button>
      </div>
    );
  }

  if (wallet.status === "wrong-network") {
    return (
      <div className="flex items-center justify-between rounded-xl border border-warning/30 bg-warning/10 p-3 text-xs">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-warning" />
          {wallet.error || "Wrong network. Switch to Sepolia."}
        </div>
        <Button variant="outline" size="sm" onClick={wallet.retry}>
          Retry
        </Button>
      </div>
    );
  }

  if (wallet.status === "error") {
    return (
      <div className="flex items-center justify-between rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-destructive" />
          {wallet.error || "Wallet connection failed."}
        </div>
        <Button variant="destructive" size="sm" onClick={wallet.retry}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between rounded-xl border border-border bg-card p-3 text-xs">
      <div className="flex items-center gap-2">
        <PlugZap className="h-4 w-4" />
        Wallet not connected.
      </div>
      <Button variant="secondary" size="sm" onClick={wallet.connect}>
        Connect Wallet
      </Button>
    </div>
  );
}
