import "server-only";
import { config } from "@/config/site";

/**
 * DexScreener market data. Public API, no key required.
 * https://docs.dexscreener.com/api/reference
 */

export interface DexPair {
  chainId: string;
  pairAddress: string;
  url: string;
  baseToken: { address: string; symbol: string };
  quoteToken: { address: string; symbol: string };
  priceUsd?: string;
  liquidity?: { usd?: number };
  volume?: { h24?: number };
  priceChange?: { h24?: number };
  marketCap?: number;
  fdv?: number;
}

const BASE = "https://api.dexscreener.com";

async function getJson<T>(url: string, revalidate = 30): Promise<T> {
  const res = await fetch(url, { next: { revalidate }, headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`dexscreener ${res.status}`);
  return (await res.json()) as T;
}

/** All pairs on the configured chain for up to 30 token addresses. */
export async function getPairsForTokens(addresses: string[]): Promise<DexPair[]> {
  if (!addresses.length) return [];
  const chain = config.elx.dexscreenerChainId;
  const out: DexPair[] = [];
  for (let i = 0; i < addresses.length; i += 30) {
    const chunk = addresses.slice(i, i + 30).join(",");
    const pairs = await getJson<DexPair[]>(`${BASE}/tokens/v1/${chain}/${chunk}`);
    if (Array.isArray(pairs)) out.push(...pairs);
  }
  return out;
}

/**
 * USD price per token, taken from the most liquid pair where it is the base
 * token. Returns a map keyed by lowercase address.
 */
export async function getPrices(addresses: string[]): Promise<Map<string, number>> {
  const pairs = await getPairsForTokens(addresses);
  const best = new Map<string, { liq: number; price: number }>();
  for (const p of pairs) {
    const a = p.baseToken.address.toLowerCase();
    const price = Number(p.priceUsd);
    if (!Number.isFinite(price) || price <= 0) continue;
    const liq = p.liquidity?.usd ?? 0;
    const cur = best.get(a);
    if (!cur || liq > cur.liq) best.set(a, { liq, price });
  }
  return new Map([...best].map(([k, v]) => [k, v.price]));
}
