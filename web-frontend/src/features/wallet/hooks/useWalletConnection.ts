import { useCallback, useEffect } from "react";
import { useWalletStore } from "@/store/wallet-store";
import { useAuthStore } from "@/store/auth.store";
import {
  assertRequiredNetwork,
  connectMetaMask,
  isWalletInstalled,
  subscribeWalletEvents,
  WalletError,
} from "@/features/wallet/services/walletProvider";

export function useWalletConnection() {
  const status = useWalletStore((state) => state.status);
  const address = useWalletStore((state) => state.address);
  const chainId = useWalletStore((state) => state.chainId);
  const isInstalled = useWalletStore((state) => state.isInstalled);
  const error = useWalletStore((state) => state.error);
  const setStatus = useWalletStore((state) => state.setStatus);
  const setConnected = useWalletStore((state) => state.setConnected);
  const setError = useWalletStore((state) => state.setError);
  const reset = useWalletStore((state) => state.reset);
  const setInstalled = useWalletStore((state) => state.setInstalled);

  useEffect(() => {
    setInstalled(isWalletInstalled());

    const unsubscribe = subscribeWalletEvents(
      (accounts) => {
        if (!accounts.length) {
          reset();
          useAuthStore.getState().clearSession();
          setInstalled(isWalletInstalled());
          return;
        }

        // If the connected wallet changed, invalidate the current auth session
        // so the user must re-authenticate with the new wallet address.
        const sessionWallet = useAuthStore.getState().user?.wallet_address;
        if (sessionWallet && sessionWallet.toLowerCase() !== accounts[0].toLowerCase()) {
          useAuthStore.getState().clearSession();
        }

        setConnected(accounts[0], chainId ?? 0);
      },
      (chainId) => {
        const parsedChainId = Number.parseInt(chainId, 16);
        if (Number.isNaN(parsedChainId)) {
          return;
        }

        if (address) {
          setConnected(address, parsedChainId);
        }
      },
    );

    return () => {
      unsubscribe?.();
    };
  }, [address, chainId, reset, setConnected, setInstalled]);

  const connect = useCallback(async () => {
    setStatus("checking");
    setInstalled(isWalletInstalled());

    if (!isWalletInstalled()) {
      setError("MetaMask is not installed.");
      return;
    }

    setStatus("connecting");

    try {
      const connection = await connectMetaMask();
      await assertRequiredNetwork(connection.chainId);
      setConnected(connection.address, connection.chainId);
    } catch (error) {
      if (error instanceof WalletError && error.code === "UNSUPPORTED_NETWORK") {
        setStatus("wrong-network");
        setError(error.message);
        return;
      }

      setError(
        error instanceof Error ? error.message : "Wallet connection failed.",
      );
    }
  }, [setConnected, setError, setInstalled, setStatus]);

  return {
    status,
    address,
    chainId,
    isInstalled,
    error,
    connect,
    retry: connect,
  };
}