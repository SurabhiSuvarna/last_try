import { BrowserProvider, type Eip1193Provider } from "ethers";
import { CHAIN_NAMESPACES, type IProvider, WALLET_ADAPTERS, WEB3AUTH_NETWORK } from "@web3auth/base";
import { EthereumPrivateKeyProvider } from "@web3auth/ethereum-provider";
import { Web3Auth } from "@web3auth/modal";

const SEPOLIA_RPC_URL =
  import.meta.env.VITE_SEPOLIA_RPC_URL ||
  "https://rpc.ankr.com/eth_sepolia/da07f21f99c67c630a4cbef4318f61fcdc09daae798d49afb7d91e5944e2701b";

const WEB3AUTH_CLIENT_ID = import.meta.env.VITE_WEB3AUTH_CLIENT_ID as string;
if (!WEB3AUTH_CLIENT_ID) {
  throw new Error('[web3auth] VITE_WEB3AUTH_CLIENT_ID is not set. Add it to your .env file.');
}

const WEB3AUTH_NETWORK_VALUE = String(
  import.meta.env.VITE_WEB3AUTH_NETWORK || "sapphire_devnet",
).toLowerCase();

const WEB3AUTH_NETWORK_MAP = {
  mainnet: WEB3AUTH_NETWORK.MAINNET,
  testnet: WEB3AUTH_NETWORK.TESTNET,
  sapphire_mainnet: WEB3AUTH_NETWORK.SAPPHIRE_MAINNET,
  sapphire_devnet: WEB3AUTH_NETWORK.SAPPHIRE_DEVNET,
} as const;

const RESOLVED_WEB3AUTH_NETWORK =
  WEB3AUTH_NETWORK_MAP[WEB3AUTH_NETWORK_VALUE as keyof typeof WEB3AUTH_NETWORK_MAP] ??
  WEB3AUTH_NETWORK.SAPPHIRE_MAINNET;

const chainConfig = {
  chainNamespace: CHAIN_NAMESPACES.EIP155,
  chainId: "0xaa36a7",
  rpcTarget: SEPOLIA_RPC_URL,
  displayName: "Ethereum Sepolia",
  blockExplorerUrl: "https://sepolia.etherscan.io",
  ticker: "SepoliaETH",
  tickerName: "Sepolia ETH",
};

const privateKeyProvider = new EthereumPrivateKeyProvider({
  config: { chainConfig },
});

export const web3AuthInstance = new Web3Auth({
  clientId: WEB3AUTH_CLIENT_ID,
  web3AuthNetwork: RESOLVED_WEB3AUTH_NETWORK,
  privateKeyProvider,
});

let initPromise: Promise<void> | null = null;

function toEip1193Provider(provider: IProvider): Eip1193Provider {
  return provider as unknown as Eip1193Provider;
}

/** Call once on app startup to pre-load the modal. */
export async function initWeb3AuthModal(): Promise<void> {
  if (!initPromise) {
    initPromise = web3AuthInstance.initModal({
      // Keep the experience focused on embedded auth (Google/Email/SMS),
      // not external wallet discovery.
      hideWalletDiscovery: true,
      modalConfig: {
        [WALLET_ADAPTERS.AUTH]: {
          label: "Sign in",
          showOnModal: true,
          showOnDesktop: true,
          showOnMobile: true,
        },
      },
    });
  }
  await initPromise;
}

/**
 * Opens the Web3Auth modal and returns the connected wallet address +
 * a signMessage helper.
 */
export async function connectWeb3AuthWallet(): Promise<{
  walletAddress: string;
  signMessage: (message: string) => Promise<string>;
  email?: string;
}> {
  await initWeb3AuthModal();

  const provider = await web3AuthInstance.connect();

  if (!provider) {
    throw new Error("Web3Auth did not return a wallet provider.");
  }

  const browserProvider = new BrowserProvider(toEip1193Provider(provider), "any");
  const signer = await browserProvider.getSigner();
  const walletAddress = await signer.getAddress();

  if (!walletAddress) {
    throw new Error("No wallet address received from Web3Auth.");
  }

  let email: string | undefined;
  try {
    const userInfo = await web3AuthInstance.getUserInfo();
    const rawEmail = (userInfo as { email?: unknown })?.email;
    if (typeof rawEmail === "string" && rawEmail.trim()) {
      email = rawEmail.trim().toLowerCase();
    }
  } catch {
    // Non-fatal: auth can still proceed with wallet signature only.
  }

  return {
    walletAddress,
    signMessage: (message: string) => signer.signMessage(message),
    email,
  };
}

/** Logs out the current Web3Auth session. */
export async function disconnectWeb3Auth(): Promise<void> {
  try {
    if (web3AuthInstance.connected) {
      await web3AuthInstance.logout();
    }
  } catch {
    // Swallow — may already be logged out
  }
}
