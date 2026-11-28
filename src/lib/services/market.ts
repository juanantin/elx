import "server-only";
import { parseAbiItem } from "viem";
import { config } from "@/config/site";
import { getClient } from "@/lib/chain/client";
import { getPairsForTokens } from "@/lib/prices/dexscreener";
import type { MarketData } from "@/lib/types";

let holderCache: { at: number; n: number } | null = null;

/** Holder count from $ELX Transfer logs since deployment (no explorer needed). Cached 2 minutes. */
async function holderCountFromChain(): Promise<number | null> {
  if (holderCache && Date.now() - holderCache.at < 120_000) return holderCache.n;
  const from = config.elx.deploymentBlock;
  if (!config.elx.address || from == null || !config.chain.rpcUrl) return null;
  const client = getClient();
  const head = await client.getBlockNumber();
  const ev = parseAbiItem("event Transfer(address indexed from, address indexed to, uint256 value)");
  const bal = new Map<string, bigint>();
  const step = BigInt(config.indexer.maxBlockRange);
  for (let b = BigInt(from); b <= head; b += step) {
    const to = b + step - 1n > head ? head : b + step - 1n;
    const logs = await client.getLogs({ address: config.elx.address, event: ev, fromBlock: b, toBlock: to, strict: true });
    for (const l of logs) {
      const { from: f, to: t, value } = l.args as { from: string; to: string; value: bigint };
      bal.set(f.toLowerCase(), (bal.get(f.toLowerCase()) ?? 0n) - value);
      bal.set(t.toLowerCase(), (bal.get(t.toLowerCase()) ?? 0n) + value);
    }
  }
  const skip = new Set(["0x0000000000000000000000000000000000000000", ...config.rewards.excludedWallets.map((a) => a.toLowerCase())]);
  let n = 0;
  for (const [a, v] of bal) if (v > 0n && !skip.has(a)) n++;
  holderCache = { at: Date.now(), n };
  return n;
}

async function holderCount(): Promise<number | null> {
  const api = config.chain.explorerApiUrl;
  if (!api || !config.elx.address) {
    try {
      return await holderCountFromChain();
    } catch (e) {
      console.warn("[market] holder count failed:", (e as Error).message);
      return null;
    }
  }
  try {
    const res = await fetch(`${api}/tokens/${config.elx.address}`, { next: { revalidate: 120 } });
    if (!res.ok) return null;
    const t = (await res.json()) as { holders_count?: string | number; holders?: string | number };
    const n = Number(t.holders_count ?? t.holders);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

/** $ELX market data from DexScreener; prefers the configured pair, then ELX/KNTQ, then deepest liquidity. */
export async function getMarket(): Promise<MarketData> {
  const elx = config.elx.address!;
  const [pairs, holders] = await Promise.all([getPairsForTokens([elx]), holderCount()]);
  const own = pairs.filter((p) => p.baseToken.address.toLowerCase() === elx.toLowerCase());
  const byLiq = [...own].sort((a, b) => (b.liquidity?.usd ?? 0) - (a.liquidity?.usd ?? 0));
  const pick =
    (config.elx.marketPairAddress && own.find((p) => p.pairAddress.toLowerCase() === config.elx.marketPairAddress!.toLowerCase())) ||
    byLiq.find((p) => p.quoteToken.symbol.toUpperCase() === "KNTQ") ||
    byLiq[0];

  if (!pick) {
    return { pairLabel: null, pairUrl: null, priceUsd: null, marketCapUsd: null, volume24hUsd: null, priceChange24h: null, liquidityUsd: null, holders };
  }
  return {
    pairLabel: `${pick.baseToken.symbol}/${pick.quoteToken.symbol}`,
    pairUrl: pick.url,
    priceUsd: pick.priceUsd ? Number(pick.priceUsd) : null,
    marketCapUsd: pick.marketCap ?? pick.fdv ?? null,
    volume24hUsd: own.reduce((s, p) => s + (p.volume?.h24 ?? 0), 0),
    priceChange24h: pick.priceChange?.h24 ?? null,
    liquidityUsd: own.reduce((s, p) => s + (p.liquidity?.usd ?? 0), 0),
    holders,
  };
}
