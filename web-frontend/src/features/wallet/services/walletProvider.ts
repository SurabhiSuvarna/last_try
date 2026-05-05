import { BrowserProvider, type Eip1193Provider } from "ethers";

export const REQUIRED_CHAIN_ID = 11155111; // Sepolia

export class WalletError extends Error {
  code:
    | "NOT_INSTALLED"
    | "REQUEST_REJECTED"
    | "UNSUPPORTED_NETWORK"
    | "NO_ACCOUNT"
    | "UNKNOWN";

  constructor(
    code:
      | "NOT_INSTALLED"
      | "REQUEST_REJECTED"
      | "UNSUPPORTED_NETWORK"
      | "NO_ACCOUNT"
      | "UNKNOWN",
    message: string,
  ) {
    super(message);
    this.code = code;
  }
}

function safeWindow(): Window | null {
  if (typeof window === "undefined") {
    return null;
  }

  return window;
}

export function getInjectedProvider(): Eip1193Provider | null {
  const win = safeWindow();
  if (!win) {
    return null;
  }

  const ethereum = (win as Window & { ethereum?: Eip1193Provider }).ethereum;
  return ethereum ?? null;
}

export function isWalletInstalled(): boolean {
  return !!getInjectedProvider();
}

export async function connectMetaMask() {
  const ethereum = getInjectedProvider();
  if (!ethereum) {
    throw new WalletError("NOT_INSTALLED", "MetaMask is not installed.");
  }

  try {
    await ethereum.request?.({ method: "eth_requestAccounts" });
    const provider = new BrowserProvider(ethereum, "any");
    const signer = await provider.getSigner();
    const address = await signer.getAddress();
    const network = await provider.getNetwork();

    if (!address) {
      throw new WalletError("NO_ACCOUNT", "No wallet account returned.");
    }

    return {
      provider,
      signer,
      address,
      chainId: Number(network.chainId),
    };
  } catch (error: unknown) {
    const errorCode = (error as { code?: number }).code;
    if (errorCode === 4001) {
      throw new WalletError("REQUEST_REJECTED", "Wallet connection was rejected.");
    }

    if (error instanceof WalletError) {
      throw error;
    }

    throw new WalletError("UNKNOWN", "Unable to connect wallet.");
  }
}

export async function assertRequiredNetwork(chainId: number): Promise<void> {
  if (chainId !== REQUIRED_CHAIN_ID) {
    throw new WalletError(
      "UNSUPPORTED_NETWORK",
      "Wrong network selected. Please switch to Sepolia.",
    );
  }
}

export function subscribeWalletEvents(
  onAccountsChanged: (accounts: string[]) => void,
  onChainChanged: (chainId: string) => void,
): (() => void) | null {
  const ethereum = getInjectedProvider();
  if (!ethereum || !ethereum.on || !ethereum.removeListener) {
    return null;
  }

  ethereum.on("accountsChanged", onAccountsChanged);
  ethereum.on("chainChanged", onChainChanged);

  return () => {
    ethereum.removeListener?.("accountsChanged", onAccountsChanged);
    ethereum.removeListener?.("chainChanged", onChainChanged);
  };
}
