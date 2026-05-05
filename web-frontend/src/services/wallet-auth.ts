import {
  authApi,
  type ConsentPayload,
  type WalletAuthMethod,
  type WalletProfile,
} from "@/services/auth.api";

type WalletAuthParams = {
  walletAddress: string;
  signMessage: (message: string) => Promise<string>;
  authMethod: WalletAuthMethod;
  consent: ConsentPayload;
  profile?: WalletProfile;
};

export async function authenticateWithWallet(params: WalletAuthParams) {
  const nonceResponse = await authApi.requestWalletNonce(
    params.walletAddress,
    params.authMethod,
    params.profile,
  );

  if (!nonceResponse.nonce) {
    throw new Error("Failed to receive wallet nonce");
  }

  const signature = await params.signMessage(nonceResponse.nonce);
  return authApi.verifyWalletSignature(
    params.walletAddress,
    signature,
    params.authMethod,
    params.consent,
    nonceResponse.challenge_id,
    params.profile,
  );
}
