import { Contract, BrowserProvider } from "ethers";

const CERTIFICATE_REGISTRY_ADDRESS =
  import.meta.env.VITE_CERTIFICATE_REGISTRY_ADDRESS ||
  "0xfd01214860d3EfA52dfFC3BeA8c7ee9B14a0E6e7";
const SEPOLIA_CHAIN_ID = 11155111;
const SEPOLIA_CHAIN_ID_HEX = "0xaa36a7";
const SEPOLIA_RPC_URL =
  import.meta.env.VITE_SEPOLIA_RPC_URL ||
  "https://rpc.ankr.com/eth_sepolia/da07f21f99c67c630a4cbef4318f61fcdc09daae798d49afb7d91e5944e2701b";
const SEPOLIA_EXPLORER_URL = "https://sepolia.etherscan.io";

const CERTIFICATE_REGISTRY_ABI = [
  "function issueCertificate(bytes32 commitmentHash) returns (uint256)",
  "function revokeCertificate(uint256 certificateId)",
  "event CertificateIssued(uint256 indexed certificateId, bytes32 indexed commitmentHash, address indexed issuer)",
  "event CertificateRevoked(uint256 indexed certificateId, address indexed actor)",
] as const;

export interface WalletIssuanceSuccess {
  row_index: number;
  row_number: number;
  commitmentHash: string;
  certificateId: string;
  txHash: string;
}

export interface WalletIssuanceFailure {
  row_index: number;
  row_number: number;
  commitmentHash: string;
  error: string;
}

export interface WalletIssuanceResult {
  issued: WalletIssuanceSuccess[];
  failed: WalletIssuanceFailure[];
  batchMode?: "wallet_sendCalls" | "single_tx_fallback";
}

interface PreparedCertificate {
  row_index?: number;
  row_number?: number;
  metadata?: Record<string, unknown> & {
    commitment_hash?: string;
  };
}

type EthereumProvider = {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
};

type ParsedCertificateIssuedEvent = {
  name: string;
  args?: {
    certificateId?: {
      toString?: () => string;
    };
  };
};

type WalletCallStatus = {
  status?: string;
  receipts?: Array<{ transactionHash?: string; txHash?: string }>;
  calls?: Array<{ transactionHash?: string; txHash?: string }>;
};

function getEthereumProvider(): EthereumProvider | null {
  const ethereum = (window as Window & { ethereum?: EthereumProvider }).ethereum;
  return ethereum ?? null;
}

function findIssuedEvent(contract: Contract, logs: readonly unknown[] | undefined): ParsedCertificateIssuedEvent | null {
  if (!Array.isArray(logs)) {
    return null;
  }

  for (const log of logs) {
    try {
      const parsed = contract.interface.parseLog(log as { topics: readonly string[]; data: string });
      if (parsed?.name === "CertificateIssued") {
        return parsed as ParsedCertificateIssuedEvent;
      }
    } catch {
      // ignore non-matching logs
    }
  }

  return null;
}

export async function issuePreparedCertificatesWithWallet(
  certificates: PreparedCertificate[],
): Promise<WalletIssuanceResult> {
  const ethereum = getEthereumProvider();
  if (!ethereum) {
    throw new Error("No wallet provider found in browser.");
  }

  // Force Sepolia so users never sign on mainnet by mistake.
  await ensureSepoliaNetwork(ethereum);

  const provider = new BrowserProvider(ethereum);
  const network = await provider.getNetwork();
  if (Number(network.chainId) !== SEPOLIA_CHAIN_ID) {
    throw new Error("Wallet is not on Sepolia. Please switch to Sepolia testnet.");
  }
  const signer = await provider.getSigner();
  const contract = new Contract(
    CERTIFICATE_REGISTRY_ADDRESS,
    CERTIFICATE_REGISTRY_ABI,
    signer,
  );

  const issued: WalletIssuanceSuccess[] = [];
  const failed: WalletIssuanceFailure[] = [];

  // Try one-approval batch path first (MetaMask / EIP-5792).
  const batchResult = await tryWalletSendCallsBatch(
    ethereum,
    provider,
    contract,
    certificates,
  );
  if (batchResult) {
    return {
      ...batchResult,
      batchMode: "wallet_sendCalls",
    };
  }

  for (const certificate of certificates) {
    const rowIndex = Number(certificate.row_index ?? -1);
    const rowNumber = Number(certificate.row_number ?? rowIndex + 2);
    const commitmentHash = String(certificate.metadata?.commitment_hash || "");

    if (!/^0x[a-fA-F0-9]{64}$/.test(commitmentHash)) {
      failed.push({
        row_index: rowIndex,
        row_number: rowNumber,
        commitmentHash,
        error: "Invalid commitment hash for certificate",
      });
      continue;
    }

    try {
      const tx = await contract.issueCertificate(commitmentHash);
      const receipt = await tx.wait();
      const event = findIssuedEvent(contract, receipt?.logs);

      const certificateId = event?.args?.certificateId?.toString?.();
      if (!certificateId) {
        throw new Error("CertificateIssued event not found in transaction receipt");
      }

      issued.push({
        row_index: rowIndex,
        row_number: rowNumber,
        commitmentHash,
        certificateId,
        txHash: tx.hash,
      });
    } catch (error) {
      failed.push({
        row_index: rowIndex,
        row_number: rowNumber,
        commitmentHash,
        error: error instanceof Error ? error.message : "Unknown wallet issuance error",
      });
    }
  }

  return { issued, failed, batchMode: "single_tx_fallback" };
}

export interface RevocationResult {
  certificateId: string;
  txHash: string;
}

export async function revokeCertificateWithWallet(
  certificateId: string,
): Promise<RevocationResult> {
  const ethereum = getEthereumProvider();
  if (!ethereum) {
    throw new Error("No wallet provider found in browser.");
  }

  await ensureSepoliaNetwork(ethereum);

  const provider = new BrowserProvider(ethereum);
  const network = await provider.getNetwork();
  if (Number(network.chainId) !== SEPOLIA_CHAIN_ID) {
    throw new Error("Wallet is not on Sepolia. Please switch to Sepolia testnet.");
  }

  const signer = await provider.getSigner();
  const contract = new Contract(
    CERTIFICATE_REGISTRY_ADDRESS,
    CERTIFICATE_REGISTRY_ABI,
    signer,
  );

  const tx = await (contract as any).revokeCertificate(BigInt(certificateId));
  await tx.wait();

  return { certificateId, txHash: tx.hash as string };
}

async function ensureSepoliaNetwork(ethereum: EthereumProvider): Promise<void> {
  try {
    await ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: SEPOLIA_CHAIN_ID_HEX }],
    });
  } catch (error: unknown) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? (error as { code?: number }).code
        : undefined;
    if (code !== 4902) {
      throw error;
    }

    await ethereum.request({
      method: "wallet_addEthereumChain",
      params: [
        {
          chainId: SEPOLIA_CHAIN_ID_HEX,
          chainName: "Ethereum Sepolia",
          rpcUrls: [SEPOLIA_RPC_URL],
          nativeCurrency: {
            name: "Sepolia ETH",
            symbol: "ETH",
            decimals: 18,
          },
          blockExplorerUrls: [SEPOLIA_EXPLORER_URL],
        },
      ],
    });
  }
}

async function tryWalletSendCallsBatch(
  ethereum: EthereumProvider,
  provider: BrowserProvider,
  contract: Contract,
  certificates: PreparedCertificate[],
): Promise<{ issued: WalletIssuanceSuccess[]; failed: WalletIssuanceFailure[] } | null> {
  if (!ethereum?.request) return null;

  const prepared = certificates
    .map((certificate) => {
      const rowIndex = Number(certificate.row_index ?? -1);
      const rowNumber = Number(certificate.row_number ?? rowIndex + 2);
      const commitmentHash = String(certificate.metadata?.commitment_hash || "");
      return { rowIndex, rowNumber, commitmentHash };
    })
    .filter((item) => /^0x[a-fA-F0-9]{64}$/.test(item.commitmentHash));

  if (prepared.length === 0) return null;

  try {
    const calls = prepared.map((item) => ({
      to: CERTIFICATE_REGISTRY_ADDRESS,
      data: contract.interface.encodeFunctionData("issueCertificate", [item.commitmentHash]),
      value: "0x0",
    }));

    const sendCallsResult = await ethereum.request({
      method: "wallet_sendCalls",
      params: [
        {
          chainId: SEPOLIA_CHAIN_ID_HEX,
          calls,
        },
      ],
    });

    const batchId =
      typeof sendCallsResult === "string"
        ? sendCallsResult
        : (sendCallsResult as { id?: string } | null)?.id;
    if (!batchId) return null;

    let statusResult: WalletCallStatus | null = null;
    for (let i = 0; i < 40; i++) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      statusResult = (await ethereum.request({
        method: "wallet_getCallsStatus",
        params: [batchId],
      })) as WalletCallStatus;
      const status = String(statusResult?.status || "").toUpperCase();
      if (status === "CONFIRMED" || status === "FAILED") break;
    }

    const txHashes = extractTxHashes(statusResult);
    if (txHashes.length === 0) return null;

    const issued: WalletIssuanceSuccess[] = [];
    const failed: WalletIssuanceFailure[] = [];

    for (let idx = 0; idx < prepared.length; idx++) {
      const item = prepared[idx];
      const txHash = txHashes[idx];
      if (!txHash) {
        failed.push({
          row_index: item.rowIndex,
          row_number: item.rowNumber,
          commitmentHash: item.commitmentHash,
          error: "No transaction hash returned for this batch call",
        });
        continue;
      }

      try {
        const receipt = await provider.getTransactionReceipt(txHash);
        const event = findIssuedEvent(contract, receipt?.logs);

        const certificateId = event?.args?.certificateId?.toString?.();
        if (!certificateId) {
          throw new Error("CertificateIssued event not found in receipt");
        }

        issued.push({
          row_index: item.rowIndex,
          row_number: item.rowNumber,
          commitmentHash: item.commitmentHash,
          certificateId,
          txHash,
        });
      } catch (error) {
        failed.push({
          row_index: item.rowIndex,
          row_number: item.rowNumber,
          commitmentHash: item.commitmentHash,
          error: error instanceof Error ? error.message : "Batch issuance receipt parse failed",
        });
      }
    }

    return { issued, failed };
  } catch {
    // Wallet doesn't support wallet_sendCalls or user rejected batch mode.
    return null;
  }
}

function extractTxHashes(statusResult: WalletCallStatus | null): string[] {
  if (!statusResult) return [];
  const hashes: string[] = [];

  const fromReceipts = Array.isArray(statusResult?.receipts)
    ? statusResult.receipts
      .map((receipt: { transactionHash?: string; txHash?: string }) => receipt?.transactionHash || receipt?.txHash)
      .filter((v: unknown): v is string => typeof v === "string")
    : [];
  hashes.push(...fromReceipts);

  const fromCalls = Array.isArray(statusResult?.calls)
    ? statusResult.calls
      .map((call: { transactionHash?: string; txHash?: string }) => call?.transactionHash || call?.txHash)
      .filter((v: unknown): v is string => typeof v === "string")
    : [];

  for (const hash of fromCalls) {
    if (!hashes.includes(hash)) hashes.push(hash);
  }

  return hashes;
}