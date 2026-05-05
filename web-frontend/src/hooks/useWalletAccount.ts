import { useAccount } from 'wagmi';
import { useAuthStore } from '@/store/auth.store';

/**
 * Unified wallet hook that works for both embedded (Web3Auth) and external
 * (MetaMask/WalletConnect) wallets.
 *
 * Priority:
 *  1. Externally connected wagmi wallet (MetaMask etc.) — most authoritative
 *  2. Embedded wallet address stored in the authenticated session (Web3Auth)
 *
 * Use this everywhere instead of wagmi's `useAccount()` so that Web3Auth
 * users don't have to additionally connect MetaMask for wallet-gated features.
 */
export function useWalletAccount() {
    const wagmiAccount = useAccount();
    const sessionWallet = useAuthStore((s) => s.user?.wallet_address);

    // If an external wallet is connected, prefer that.
    if (wagmiAccount.address) {
        return {
            address: wagmiAccount.address as `0x${string}`,
            isConnected: true,
            source: 'external' as const,
        };
    }

    // Fall back to the embedded wallet from the auth session.
    if (sessionWallet) {
        return {
            address: sessionWallet as `0x${string}`,
            isConnected: true,
            source: 'embedded' as const,
        };
    }

    return {
        address: undefined,
        isConnected: false,
        source: null,
    };
}
