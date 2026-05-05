import { useCallback } from 'react';
import { useSignMessage } from 'wagmi';
import { useWalletAccount } from './useWalletAccount';
import { web3AuthInstance } from '@/lib/web3auth';
import { BrowserProvider } from 'ethers';
import type { IProvider } from '@web3auth/base';

/**
 * Unified sign-message hook that works for both embedded (Web3Auth) and
 * external (MetaMask) wallets.
 *
 * - External wallet: delegates to wagmi's useSignMessage (passes account address)
 * - Embedded wallet: calls web3AuthInstance's provider via ethers BrowserProvider
 */
export function useWalletSignMessage() {
    const { address, source } = useWalletAccount();
    const { signMessageAsync: wagmiSignMessageAsync } = useSignMessage();

    const signMessageAsync = useCallback(
        async ({ message }: { message: string }): Promise<`0x${string}`> => {
            if (source === 'external' && address) {
                // Wagmi v2 requires an explicit account when calling outside the connector context
                return wagmiSignMessageAsync({ account: address, message });
            }

            // Embedded wallet path via Web3Auth
            const provider = web3AuthInstance.provider;
            if (!provider) {
                throw new Error('Web3Auth wallet is not connected. Please sign in again.');
            }

            const browserProvider = new BrowserProvider(provider as unknown as import('ethers').Eip1193Provider, 'any');
            const signer = await browserProvider.getSigner();
            const sig = await signer.signMessage(message);
            return sig as `0x${string}`;
        },
        [source, address, wagmiSignMessageAsync],
    );

    return { signMessageAsync };
}
