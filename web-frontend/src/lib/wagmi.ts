import { createConfig, http } from "wagmi";
import { injected } from "wagmi/connectors";
import { mainnet, sepolia } from "wagmi/chains";

const SEPOLIA_RPC_URL =
  import.meta.env.VITE_SEPOLIA_RPC_URL ||
  "https://rpc.ankr.com/eth_sepolia/da07f21f99c67c630a4cbef4318f61fcdc09daae798d49afb7d91e5944e2701b";

const MAINNET_RPC_URL =
  import.meta.env.VITE_MAINNET_RPC_URL ||
  "https://rpc.ankr.com/eth";

export const config = createConfig({
  chains: [sepolia, mainnet],
  transports: {
    [sepolia.id]: http(SEPOLIA_RPC_URL, { batch: false }),
    [mainnet.id]: http(MAINNET_RPC_URL, { batch: false }),
  },
  connectors: [
    injected({
      target: "metaMask",
    }),
  ],
  ssr: false,
});