/**
 * DEMO DATA — for local development and design review only.
 *
 * Used exclusively when SITE_MODE=demo. Every response produced from this
 * module is returned with status "demo" and the UI shows a persistent
 * "Demo data" banner. Never enable demo mode in production.
 */
import type {
  BasketData,
  BasketSymbol,
  ChartPoint,
  HistoryData,
  MarketData,
  NextData,
  PotData,
  RangeKey,
  RoundDetail,
  StatsData,
  WalletData,
} from "@/lib/types";

const SYMBOLS: BasketSymbol[] = ["VOLTA", "MONTRA", "LIQUIDV", "POCKET", "BLOB"];
const PRICES: Record<BasketSymbol, number> = { VOLTA: 0.00048, MONTRA: 0.0155, LIQUIDV: 0.0033, POCKET: 0.0018, BLOB: 0.0011 };
const INTERVAL = 30 * 60;
const DAY = 86_400;

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

interface DemoRound {
  number: number;
  at: number;
  usd: number;
  recipients: number;
  split: Record<BasketSymbol, number>;
}

let cache: { built: number; rounds: DemoRound[] } | null = null;

function rounds(): DemoRound[] {
  const nowSlot = Math.floor(Date.now() / 1000 / INTERVAL) * INTERVAL;
  if (cache && cache.built === nowSlot) return cache.rounds;
  const r = rng(42);
  const count = 45 * 48; // 45 days of 30-minute rounds
  const out: DemoRound[] = [];
  for (let i = 0; i < count; i++) {
    const at = nowSlot - (count - 1 - i) * INTERVAL;
    const growth = 0.35 + (i / count) * 0.9;
    const usd = Math.round((140 + r() * 120) * growth * 100) / 100;
    const split = Object.fromEntries(SYMBOLS.map((s) => [s, 0.17 + r() * 0.06])) as Record<BasketSymbol, number>;
    const tot = SYMBOLS.reduce((a, s) => a + split[s], 0);
    SYMBOLS.forEach((s) => (split[s] /= tot));
    out.push({ number: i + 1, at, usd, recipients: Math.round(900 + (i / count) * 3900 + r() * 60), split });
  }
  cache = { built: nowSlot, rounds: out };
  return out;
}

const iso = (s: number) => new Date(s * 1000).toISOString();
const now = () => Math.floor(Date.now() / 1000);
const fakeHash = (n: number, k = 0) => "0x" + ((n * 2654435761 + k * 97) >>> 0).toString(16).padStart(8, "0").repeat(8);

export const demo = {
  stats(): StatsData {
    const rs = rounds();
    const last = rs[rs.length - 1];
    return {
      totalDistributedUsd: rs.reduce((s, r) => s + r.usd, 0),
      unpricedRounds: 0,
      estimatedRounds: 0,
      distributed24hUsd: rs.filter((r) => r.at >= now() - DAY).reduce((s, r) => s + r.usd, 0),
      holdersRewarded: 4892,
      completedRounds: rs.length,
      lastDistributionUsd: last.usd,
      lastDistributionAt: iso(last.at),
      lastIndexedBlock: 12_150_000,
    };
  },
  pot(): PotData {
    const rs = rounds();
    const elapsed = (now() - rs[rs.length - 1].at) / INTERVAL;
    const usd = Math.round(rs[rs.length - 1].usd * (0.15 + elapsed * 0.85) * 100) / 100;
    return {
      amount: (usd / 62.5).toFixed(4),
      symbol: "HYPE",
      usd,
      priceUsd: 62.5,
      allocations: SYMBOLS.map((s) => ({ symbol: s, allocationBps: 2000, estimatedUsd: usd * 0.2 })),
    };
  },
  next(): NextData {
    const rs = rounds();
    const lastAt = rs[rs.length - 1].at * 1000;
    return { status: "scheduled", nextAt: lastAt + INTERVAL * 1000, lastAt, intervalSeconds: INTERVAL, round: rs.length + 1, source: "schedule", typicalIntervalSeconds: INTERVAL };
  },
  basket(range: RangeKey): BasketData {
    const rs = rounds();
    const span = { "24h": DAY, "7d": 7 * DAY, "30d": 30 * DAY, all: Infinity }[range];
    const pick = (from: number) => rs.filter((r) => r.at >= from);
    const sum = (list: DemoRound[], s: BasketSymbol) => list.reduce((a, r) => a + r.usd * r.split[s], 0);
    const inRange = pick(now() - span);
    const d24 = pick(now() - DAY);
    const total = SYMBOLS.reduce((a, s) => a + sum(inRange, s), 0);
    return {
      range,
      rows: SYMBOLS.map((s) => {
        const usd = sum(inRange, s);
        const u24 = sum(d24, s);
        const life = sum(rs, s);
        return {
          symbol: s,
          name: s.charAt(0) + s.slice(1).toLowerCase(),
          address: null,
          priceUsd: PRICES[s],
          allocationBps: 2000,
          actualShare: total ? usd / total : null,
          distributedAmount: (usd / PRICES[s]).toFixed(2),
          distributedUsd: usd,
          amount24h: (u24 / PRICES[s]).toFixed(2),
          usd24h: u24,
          lifetimeAmount: (life / PRICES[s]).toFixed(2),
          lifetimeUsd: life,
        };
      }),
    };
  },
  chart(): ChartPoint[] {
    const by = new Map<string, number>();
    for (const r of rounds()) {
      const k = iso(r.at).slice(0, 10);
      by.set(k, (by.get(k) ?? 0) + r.usd);
    }
    return [...by].map(([date, usd]) => ({ date, usd: Math.round(usd * 100) / 100 }));
  },
  history(page: number, pageSize: number): HistoryData {
    const rs = [...rounds()].reverse();
    return {
      page,
      pageSize,
      total: rs.length,
      rounds: rs.slice((page - 1) * pageSize, page * pageSize).map((r) => ({
        number: r.number,
        startedAt: iso(r.at - 40),
        endedAt: iso(r.at),
        totalUsd: r.usd,
        estimated: false,
        recipients: r.recipients,
        status: "completed",
        txHash: fakeHash(r.number),
        txUrl: null,
      })),
    };
  },
  round(n: number): RoundDetail | null {
    const r = rounds().find((x) => x.number === n);
    if (!r) return null;
    return {
      number: r.number,
      startedAt: iso(r.at - 40),
      endedAt: iso(r.at),
      totalUsd: r.usd,
      estimated: false,
      recipients: r.recipients,
      status: "completed",
      txHash: fakeHash(r.number),
      txUrl: null,
      potSymbol: "HYPE",
      tokens: SYMBOLS.map((s) => {
        const usd = r.usd * r.split[s];
        const qty = (usd / PRICES[s]).toFixed(2);
        return {
          symbol: s,
          spentAmount: (usd / 62.5).toFixed(4),
          spentUsd: usd,
          purchasedAmount: qty,
          distributedAmount: qty,
          undistributedAmount: null,
          recipients: r.recipients,
          usd,
        };
      }),
      txs: [
        ...SYMBOLS.map((_, i) => ({ hash: fakeHash(r.number, i + 1), kind: "purchase" as const, url: null })),
        { hash: fakeHash(r.number), kind: "distribution" as const, url: null },
      ],
    };
  },
  wallet(address: string): WalletData {
    const rs = rounds();
    const share = 0.0042;
    const recent = rs.slice(-30);
    const history = recent
      .flatMap((r) =>
        SYMBOLS.map((s) => {
          const usd = r.usd * r.split[s] * share;
          return { round: r.number, at: iso(r.at), symbol: s, amount: (usd / PRICES[s]).toFixed(4), usd, txHash: fakeHash(r.number), txUrl: null };
        }),
      )
      .reverse();
    const lifetime = rs.reduce((a, r) => a + r.usd * share, 0);
    return {
      address,
      elxBalance: "4200000",
      eligible: true,
      eligibilityReason: null,
      shareOfEligibleSupply: share,
      lifetimeUsd: lifetime,
      usd24h: rs.filter((r) => r.at >= now() - DAY).reduce((a, r) => a + r.usd * share, 0),
      estimatedNextUsd: (demo.pot().usd ?? 0) * share,
      distributionsReceived: rs.length,
      tokens: SYMBOLS.map((s) => {
        const usd = rs.reduce((a, r) => a + r.usd * r.split[s] * share, 0);
        return {
          symbol: s,
          amount: (usd / PRICES[s]).toFixed(4),
          usdAtDistribution: usd,
          usdNow: usd * 1.04,
          amount24h: ((usd / 45) / PRICES[s]).toFixed(4),
        };
      }),
      history,
    };
  },
  market(): MarketData {
    return {
      pairLabel: "ELX/KNTQ",
      pairUrl: null,
      priceUsd: 0.000412,
      marketCapUsd: 412_000,
      volume24hUsd: 186_400,
      priceChange24h: 4.8,
      liquidityUsd: 96_300,
      holders: 5210,
    };
  },
};
