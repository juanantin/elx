import "server-only";
import { createPublicClient, defineChain, http, type PublicClient } from "viem";
import { config } from "@/config/site";

let client: PublicClient | null = null;

/** Shared viem client for the Elysium chain (server-side only). */
export function getClient(): PublicClient {
  if (client) return client;
  if (!config.chain.rpcUrl || !config.chain.id) {
    throw new Error("RPC_URL and CHAIN_ID must be configured");
  }
  const chain = defineChain({
    id: config.chain.id,
    name: config.chain.name,
    nativeCurrency: { name: config.chain.nativeSymbol || "Native", symbol: config.chain.nativeSymbol || "ETH", decimals: 18 },
    rpcUrls: { default: { http: [config.chain.rpcUrl] } },
    // Multicall3 (canonical address, deployed on Elysium) batches contract reads.
    contracts: { multicall3: { address: "0xcA11bde05977b3631167028862bE2a173976CA11" } },
    blockExplorers: config.chain.explorerUrl
      ? { default: { name: "Explorer", url: config.chain.explorerUrl } }
      : undefined,
  });
  client = createPublicClient({
    chain,
    batch: { multicall: { wait: 16 } },
    transport: http(config.chain.rpcUrl, {
      // Public Elysium RPCs are rate limited; avoid large JSON-RPC batches
      // and back off exponentially (viem doubles retryDelay per attempt).
      batch: { batchSize: Number(process.env.RPC_BATCH_SIZE ?? 10), wait: 20 },
      retryCount: 6,
      retryDelay: 800,
      timeout: 20_000,
    }),
  }) as PublicClient;
  return client;
}

export const erc20Abi = [
  { type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ name: "a", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "totalSupply", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "decimals", stateMutability: "view", inputs: [], outputs: [{ type: "uint8" }] },
  {
    type: "event",
    name: "Transfer",
    inputs: [
      { name: "from", type: "address", indexed: true },
      { name: "to", type: "address", indexed: true },
      { name: "value", type: "uint256", indexed: false },
    ],
  },
] as const;

export const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef" as const;
