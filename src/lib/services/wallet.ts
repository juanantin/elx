import "server-only";
import { parseAbiItem, parseUnits, type AbiFunction, type Address } from "viem";
import { config, explorerTx } from "@/config/site";
import { erc20Abi, getClient } from "@/lib/chain/client";
import { getPrices } from "@/lib/prices/dexscreener";
import { getStore } from "@/lib/store";
import type { BasketSymbol, WalletData, WalletHistoryItem, WalletTokenRewards } from "@/lib/types";
import { rawToDecimal, rawToNumber } from "@/lib/units";
import { getPot } from "./rewards";

/**
 * Wallet rewards. Only transfers FROM a configured distributor address are
 * counted (see indexer), so unrelated incoming transfers never inflate totals.
 */
export async function getWallet(address: Address): Promise<WalletData> {
  const client = getClient();
  const store = getStore();
  const elx = config.elx.address!;
  const excluded = config.rewards.excludedWallets;
  const lower = address.toLowerCase();
  const isExcluded = excluded.some((e) => e.toLowerCase() === lower) || config.rewards.distributors.some((d) => d.toLowerCase() === lower);

  const [balance, supply, excludedBalances, payouts] = await Promise.all([
    client.readContract({ address: elx, abi: erc20Abi, functionName: "balanceOf", args: [address] }),
    client.readContract({ address: elx, abi: erc20Abi, functionName: "totalSupply" }),
    Promise.all(excluded.map((e) => client.readContract({ address: elx, abi: erc20Abi, functionName: "balanceOf", args: [e] }))),
    store.walletPayouts(address),
  ]);

  // The distributor's own exclusion list is authoritative when available.
  let contractExcluded = false;
  if (config.rewards.excludedFunction && config.rewards.distributors[0]) {
    try {
      const fn = parseAbiItem(`function ${config.rewards.excludedFunction} view returns (bool)`) as AbiFunction;
      contractExcluded = (await client.readContract({ address: config.rewards.distributors[0], abi: [fn], functionName: fn.name, args: [address] })) as boolean;
    } catch (e) {
      console.warn("[wallet] excluded() read failed:", (e as Error).message);
    }
  }

  // Eligibility
  const min = config.rewards.minHolding ? parseUnits(config.rewards.minHolding, config.elx.decimals) : 0n;
  let eligible: boolean | null = true;
  let reason: string | null = null;
  if (isExcluded || contractExcluded) {
    eligible = false;
    reason = "Excluded wallet (protocol, pool or team address)";
  } else if (balance === 0n) {
    eligible = false;
    reason = "No $ELX held";
  } else if (balance < min) {
    eligible = false;
    reason = `Below the minimum of ${config.rewards.minHolding} $ELX`;
  }

  const eligibleSupply = supply - excludedBalances.reduce((s, b) => s + b, 0n);
  const share = eligible && eligibleSupply > 0n ? Number((balance * 10n ** 12n) / eligibleSupply) / 1e12 : eligible === false ? 0 : null;

  // Rewards received, joined with round info for distribution-time prices.
  const txs = await store.getDistributionTxs([...new Set(payouts.map((p) => p.txHash))]);
  const roundByTx = new Map(txs.map((t) => [t.txHash, t.roundNumber]));
  const minTime = payouts.reduce((m, p) => Math.min(m, p.blockTime), Infinity);
  const rounds = Number.isFinite(minTime) ? await store.roundsSince(minTime - 1) : [];
  const priceAt = new Map<string, number | null>();
  for (const r of rounds) for (const t of r.tokens) priceAt.set(`${r.number}:${t.symbol}`, t.priceUsd);

  let currentPrices = new Map<string, number>();
  try {
    currentPrices = await getPrices(config.rewards.basket.map((t) => t.address!).filter(Boolean));
  } catch {
    /* current value unavailable */
  }

  const since24 = Math.floor(Date.now() / 1000) - 86_400;
  const history: WalletHistoryItem[] = [];
  const agg = new Map<BasketSymbol, { raw: bigint; raw24: bigint; usdAt: number; unpriced: boolean }>();
  let lifetimeUsd = 0;
  let usd24h = 0;
  for (const p of payouts) {
    const def = config.rewards.basket.find((b) => b.symbol === p.token)!;
    const round = roundByTx.get(p.txHash) ?? null;
    const price = round != null ? priceAt.get(`${round}:${p.token}`) ?? null : null;
    const amt = rawToNumber(p.amount, def.decimals);
    const usd = price != null ? amt * price : null;
    const a = agg.get(p.token) ?? { raw: 0n, raw24: 0n, usdAt: 0, unpriced: false };
    a.raw += BigInt(p.amount);
    if (p.blockTime >= since24) a.raw24 += BigInt(p.amount);
    if (usd != null) a.usdAt += usd;
    else a.unpriced = true;
    agg.set(p.token, a);
    if (usd != null) {
      lifetimeUsd += usd;
      if (p.blockTime >= since24) usd24h += usd;
    }
    history.push({
      round,
      at: new Date(p.blockTime * 1000).toISOString(),
      symbol: p.token,
      amount: rawToDecimal(p.amount, def.decimals),
      usd,
      txHash: p.txHash,
      txUrl: explorerTx(p.txHash),
    });
  }
  history.sort((a, b) => b.at.localeCompare(a.at));

  const tokens: WalletTokenRewards[] = config.rewards.basket.map((t) => {
    const a = agg.get(t.symbol);
    const price = t.address ? currentPrices.get(t.address.toLowerCase()) ?? null : null;
    return {
      symbol: t.symbol,
      amount: rawToDecimal(a?.raw ?? 0n, t.decimals),
      usdAtDistribution: a ? (a.unpriced && a.usdAt === 0 ? null : a.usdAt) : 0,
      usdNow: price != null ? rawToNumber(a?.raw ?? 0n, t.decimals) * price : null,
      amount24h: rawToDecimal(a?.raw24 ?? 0n, t.decimals),
    };
  });

  let estimatedNextUsd: number | null = null;
  if (share != null && config.rewards.feeCollectors.length) {
    try {
      const pot = await getPot();
      estimatedNextUsd = pot.usd != null ? pot.usd * share : null;
    } catch {
      estimatedNextUsd = null;
    }
  }

  return {
    address,
    elxBalance: rawToDecimal(balance, config.elx.decimals),
    eligible,
    eligibilityReason: reason,
    shareOfEligibleSupply: share,
    lifetimeUsd: payouts.length ? lifetimeUsd : 0,
    usd24h,
    estimatedNextUsd,
    distributionsReceived: new Set(payouts.map((p) => roundByTx.get(p.txHash) ?? p.txHash)).size,
    tokens,
    history: history.slice(0, 200),
  };
}
