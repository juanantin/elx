import "server-only";
import { config } from "@/config/site";
import { getPairsForTokens } from "@/lib/prices/dexscreener";
import type { MarketData } from "@/lib/types";

async function holderCount(): Promise<number | null> {
  const api = config.chain.explorerApiUrl;
  if (!api || !config.elx.address) return null;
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
