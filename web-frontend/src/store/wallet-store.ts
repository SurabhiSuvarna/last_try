import { create } from "zustand";
import type { WalletSnapshot, WalletStatus } from "@/features/wallet/types/wallet";

type WalletStore = WalletSnapshot & {
  setStatus: (status: WalletStatus) => void;
  setConnected: (address: string, chainId: number) => void;
  setError: (error: string) => void;
  reset: () => void;
  setInstalled: (isInstalled: boolean) => void;
};

const initialState: WalletSnapshot = {
  status: "idle",
  address: null,
  chainId: null,
  isInstalled: false,
  error: null,
};

export const useWalletStore = create<WalletStore>((set) => ({
  ...initialState,
  setStatus: (status) => set({ status }),
  setConnected: (address, chainId) =>
    set({ status: "connected", address, chainId, error: null }),
  setError: (error) => set({ status: "error", error }),
  setInstalled: (isInstalled) => set({ isInstalled }),
  reset: () => set(initialState),
}));
