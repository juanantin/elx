import "server-only";
import { parseAbiItem, type AbiFunction } from "viem";
import { config, explorerTx, type BasketToken } from "@/config/site";
import { erc20Abi, getClient } from "@/lib/chain/client";
import { getPrices } from "@/lib/prices/dexscreener";
import { getStore } from "@/lib/store";
import type { RoundRecord } from "@/lib/store/types";
import type {
  BasketData,
  BasketRow,
  ChartPoint,
  HistoryData,
  NextData,
  PotData,
  RangeKey,
  RoundDetail,
  RoundSummary,
  StatsData,
} from "@/lib/types";
import { rawToDecimal, rawToNumber, sumRaw } from "@/lib/units";

const DAY = 86_400;
const now = () => Math.floor(Date.now() / 1000);

export const RANGE_SECONDS: Record<RangeKey, number | null> = { "24h": DAY, "7d": 7 * DAY, "30d": 30 * DAY, all: null };

/* ---------------- Stats ---------------- */

export async function getStats(): Promise<StatsData> {
  const store = getStore();
  const [rounds, holders, state] = await Promise.all([store.roundsSince(0), store.countRecipients(), store.getState()]);
  const last = rounds[rounds.length - 1] ?? null;
  const since24 = now() - DAY;
  const priced = rounds.filter((r) => r.totalUsd != null);
  return {
    totalDistributedUsd: rounds.length ? priced.reduce((s, r) => s + r.totalUsd!, 0) : 0,
    unpricedRounds: rounds.length - priced.length,
    estimatedRounds: rounds.filter((r) => r.priceEstimated).length,
    distributed24hUsd: rounds.filter((r) => r.endedAt >= since24).reduce((s, r) => s + (r.totalUsd ?? 0), 0),
    holdersRewarded: holders,
    completedRounds: rounds.length,
    lastDistributionUsd: last?.totalUsd ?? null,
    lastDistributionAt: last ? new Date(last.endedAt * 1000).toISOString() : null,
    lastIndexedBlock: state?.lastBlock ?? null,
  };
}

/* ---------------- Pot ---------------- */

export function potRequires(): string[] {
  const m: string[] = [];
  if (!config.rewards.feeCollectors.length) m.push("FEE_COLLECTOR_ADDRESS");
  if (config.rewards.pot.kind === "erc20" && !config.rewards.pot.address) m.push("POT_ASSET_ADDRESS");
  return m;
}

let potCache: { at: number; data: PotData } | null = null;

/** Current pot, cached briefly: it is read by both the pot panel and wallet estimates. */
export async function getPot(): Promise<PotData> {
  if (potCache && Date.now() - potCache.at < 15_000) return potCache.data;
  const data = await readPot();
  potCache = { at: Date.now(), data };
  return data;
}

async function readPot(): Promise<PotData> {
  const client = getClient();
  const pot = config.rewards.pot;
  // The pot is everything waiting to be used: fee collector + distributor balances.
  const balances = await Promise.all(
    config.rewards.feeCollectors.map((holder) =>
      pot.kind === "native"
        ? client.getBalance({ address: holder })
        : client.readContract({ address: pot.address!, abi: erc20Abi, functionName: "balanceOf", args: [holder] }),
    ),
  );
  const raw = balances.reduce((s, b) => s + b, 0n);
  let priceUsd: number | null = null;
  if (pot.priceAddress) {
    try {
      priceUsd = (await getPrices([pot.priceAddress])).get(pot.priceAddress.toLowerCase()) ?? null;
    } catch {
      priceUsd = null;
    }
  }
  const amount = rawToDecimal(raw, pot.decimals);
  const usd = priceUsd != null ? Number(amount) * priceUsd : null;
  return {
    amount,
    symbol: pot.symbol,
    usd,
    priceUsd,
    allocations: config.rewards.basket.map((t) => ({
      symbol: t.symbol,
      allocationBps: t.allocationBps,
      estimatedUsd: usd != null ? (usd * t.allocationBps) / 10_000 : null,
    })),
  };
}

/* ---------------- Next distribution ---------------- */

export async function getNext(): Promise<NextData> {
  const store = getStore();
  const [recent, open, count] = await Promise.all([store.listRounds(0, 11), store.getOpenDistributionTxs(), store.countRounds()]);
  const last = recent[0] ?? null;
  const interval = config.rewards.intervalSeconds;
  const lastAt = last ? last.endedAt * 1000 : null;
  const round = count + 1;

  // Observed cadence: median gap between recent rounds (informational only).
  const gaps = recent.slice(0, -1).map((r, i) => r.endedAt - recent[i + 1].endedAt).filter((g) => g > 0).sort((x, y) => x - y);
  const typicalIntervalSeconds = gaps.length >= 2 ? gaps[Math.floor(gaps.length / 2)] : null;
  const base = { lastAt, intervalSeconds: interval, round, typicalIntervalSeconds };

  if (open.length) return { ...base, status: "in_progress", nextAt: null, source: null };

  // Authoritative: read the schedule from the distributor contract.
  if (config.rewards.nextTimeFunction && config.rewards.distributors[0]) {
    try {
      const fn = parseAbiItem(`function ${config.rewards.nextTimeFunction} view returns (uint256)`) as AbiFunction;
      const ts = (await getClient().readContract({ address: config.rewards.distributors[0], abi: [fn], functionName: fn.name })) as bigint;
      const nextAt = Number(ts) * 1000;
      if (nextAt > 0) return { ...base, status: nextAt > Date.now() ? "scheduled" : "due", nextAt, source: "contract" };
    } catch (e) {
      console.warn("[next] contract read failed:", (e as Error).message);
    }
  }

  // Fixed schedule anchored on the last real on-chain distribution.
  if (interval && lastAt) {
    const nextAt = lastAt + interval * 1000;
    return { ...base, status: nextAt > Date.now() ? "scheduled" : "due", nextAt, source: "schedule" };
  }

  return { ...base, status: last ? "unknown" : "awaiting_first", nextAt: null, source: null };
}

/* ---------------- Basket ---------------- */

function tokenTotals(rounds: RoundRecord[], t: BasketToken) {
  const entries = rounds.flatMap((r) => r.tokens.filter((x) => x.symbol === t.symbol));
  const raw = sumRaw(entries.map((e) => e.distributed));
  return {
    amount: rawToDecimal(raw, t.decimals),
    usd: entries.reduce((s, e) => s + (e.usd ?? 0), 0),
  };
}

export async function getBasket(range: RangeKey): Promise<BasketData> {
  const store = getStore();
  const all = await store.roundsSince(0);
  const span = RANGE_SECONDS[range];
  const inRange = span ? all.filter((r) => r.endedAt >= now() - span) : all;
  const last24 = all.filter((r) => r.endedAt >= now() - DAY);
  const basket = config.rewards.basket;

  let prices = new Map<string, number>();
  try {
    prices = await getPrices(basket.map((t) => t.address!).filter(Boolean));
  } catch {
    /* prices shown as unavailable */
  }

  const rows: BasketRow[] = basket.map((t) => {
    const r = tokenTotals(inRange, t);
    const d = tokenTotals(last24, t);
    const l = tokenTotals(all, t);
    return {
      symbol: t.symbol,
      name: t.name,
      address: t.address,
      priceUsd: t.address ? prices.get(t.address.toLowerCase()) ?? null : null,
      allocationBps: t.allocationBps,
      actualShare: null,
      distributedAmount: r.amount,
      distributedUsd: r.usd,
      amount24h: d.amount,
      usd24h: d.usd,
      lifetimeAmount: l.amount,
      lifetimeUsd: l.usd,
    };
  });
  const total = rows.reduce((s, r) => s + (r.distributedUsd ?? 0), 0);
  for (const r of rows) r.actualShare = total > 0 ? (r.distributedUsd ?? 0) / total : null;
  return { range, rows };
}

/* ---------------- Chart ---------------- */

export async function getChart(): Promise<ChartPoint[]> {
  const rounds = await getStore().roundsSince(0);
  const byDay = new Map<string, number>();
  for (const r of rounds) {
    const day = new Date(r.endedAt * 1000).toISOString().slice(0, 10);
    byDay.set(day, (byDay.get(day) ?? 0) + (r.totalUsd ?? 0));
  }
  if (!rounds.length) return [];
  // Fill gaps so the chart has a continuous daily axis.
  const out: ChartPoint[] = [];
  const start = new Date(rounds[0].endedAt * 1000);
  start.setUTCHours(0, 0, 0, 0);
  for (let d = start.getTime(); d <= Date.now(); d += DAY * 1000) {
    const key = new Date(d).toISOString().slice(0, 10);
    out.push({ date: key, usd: byDay.get(key) ?? 0 });
  }
  return out;
}

/* ---------------- History ---------------- */

function summary(r: RoundRecord): RoundSummary {
  const lastDist = [...r.txs].reverse().find((t) => t.kind === "distribution");
  return {
    number: r.number,
    startedAt: new Date(r.startedAt * 1000).toISOString(),
    endedAt: new Date(r.endedAt * 1000).toISOString(),
    totalUsd: r.totalUsd,
    estimated: !!r.priceEstimated,
    recipients: r.recipients,
    // Purchases run continuously, so tokens bought in a round's window but not yet
    // paid out simply carry over to the next round; that is not a failed round.
    status: "completed",
    txHash: lastDist?.hash ?? null,
    txUrl: lastDist ? explorerTx(lastDist.hash) : null,
  };
}

export async function getHistory(page: number, pageSize: number): Promise<HistoryData> {
  const store = getStore();
  const [total, rounds] = await Promise.all([store.countRounds(), store.listRounds((page - 1) * pageSize, pageSize)]);
  return { rounds: rounds.map(summary), page, pageSize, total };
}

export async function getRoundDetail(n: number): Promise<RoundDetail | null> {
  const r = await getStore().getRound(n);
  if (!r) return null;
  const pot = config.rewards.pot;
  return {
    ...summary(r),
    potSymbol: pot.symbol,
    tokens: r.tokens.map((t) => {
      const def = config.rewards.basket.find((b) => b.symbol === t.symbol)!;
      const undistributed =
        t.purchased != null && BigInt(t.purchased) > BigInt(t.distributed) ? (BigInt(t.purchased) - BigInt(t.distributed)).toString() : null;
      const spentNum = t.spent != null ? rawToNumber(t.spent, pot.decimals) : null;
      return {
        symbol: t.symbol,
        spentAmount: t.spent != null ? rawToDecimal(t.spent, pot.decimals) : null,
        spentUsd: spentNum != null && r.spent && r.spentUsd != null ? (spentNum / rawToNumber(r.spent, pot.decimals)) * r.spentUsd : null,
        purchasedAmount: t.purchased != null ? rawToDecimal(t.purchased, def.decimals) : null,
        distributedAmount: rawToDecimal(t.distributed, def.decimals),
        undistributedAmount: undistributed ? rawToDecimal(undistributed, def.decimals) : null,
        recipients: t.recipients,
        usd: t.usd,
      };
    }),
    txs: r.txs.map((t) => ({ ...t, url: explorerTx(t.hash) })),
  };
}
