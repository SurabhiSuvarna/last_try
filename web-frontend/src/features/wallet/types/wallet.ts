export type WalletStatus =
  | "idle"
  | "checking"
  | "connecting"
  | "connected"
  | "wrong-network"
  | "error";

export interface WalletSnapshot {
  status: WalletStatus;
  address: string | null;
  chainId: number | null;
  isInstalled: boolean;
  error: string | null;
}
