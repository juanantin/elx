/**
 * Shared, client-safe types for API responses.
 * Token quantities travel as decimal strings (already scaled by decimals)
 * so no precision is lost in JSON; raw integer amounts stay server-side.
 */

export type BasketSymbol = "VOLTA" | "MONTRA" | "LIQUIDV" | "POCKET" | "BLOB";

export type DataStatus =
  | "ok" // real, verified data
  | "demo" // clearly labeled demo data (development only)
  | "prelaunch" // token not launched yet
  | "unconfigured" // live mode, but required config is missing
  | "unavailable" // a data source failed
  | "error";

export interface ApiEnvelope<T> {
  status: DataStatus;
  data: T | null;
  /** When the underlying data was last successfully refreshed (ISO). */
  updatedAt: string | null;
  stale: boolean;
  message?: string;
  missing?: string[];
}

export interface StatsData {
  totalDistributedUsd: number | null;
  /** Rounds whose USD value could not be priced at distribution time. */
  unpricedRounds: number;
  /** Rounds valued at a later price because no snapshot near the round existed. */
  estimatedRounds: number;
  distributed24hUsd: number | null;
  holdersRewarded: number | null;
  completedRounds: number | null;
  lastDistributionUsd: number | null;
  lastDistributionAt: string | null;
  lastIndexedBlock: number | null;
}

export interface PotData {
  amount: string | null; // in pot asset units
  symbol: string;
  usd: number | null;
  priceUsd: number | null;
  allocations: { symbol: BasketSymbol; allocationBps: number; estimatedUsd: number | null }[];
}

export type NextStatus =
  | "scheduled" // countdown is valid
  | "due" // scheduled time reached, waiting for on-chain execution
  | "in_progress" // payouts are being sent right now
  | "awaiting_first" // no distribution has happened yet
  | "unknown"; // timing cannot be determined

export interface NextData {
  status: NextStatus;
  /** Unix ms of the next distribution, only when known. */
  nextAt: number | null;
  /** Unix ms of the last completed distribution. */
  lastAt: number | null;
  intervalSeconds: number | null;
  /** Round number that the next distribution will have. */
  round: number | null;
  /** Where the timing comes from. */
  source: "contract" | "schedule" | null;
  /** Median spacing of recent rounds, observed on-chain (informational). */
  typicalIntervalSeconds: number | null;
}

export interface BasketRow {
  symbol: BasketSymbol;
  name: string;
  address: string | null;
  priceUsd: number | null;
  allocationBps: number;
  /** Actual share of USD distributed in the selected range (0-1). */
  actualShare: number | null;
  distributedAmount: string | null; // range, native units
  distributedUsd: number | null; // range, at distribution-time prices
  amount24h: string | null;
  usd24h: number | null;
  lifetimeAmount: string | null;
  lifetimeUsd: number | null;
}

export type RangeKey = "24h" | "7d" | "30d" | "all";

export interface BasketData {
  range: RangeKey;
  rows: BasketRow[];
}

export interface RoundTokenDetail {
  symbol: BasketSymbol;
  spentAmount: string | null; // pot asset units spent buying this token
  spentUsd: number | null;
  purchasedAmount: string | null;
  distributedAmount: string;
  undistributedAmount: string | null;
  recipients: number;
  usd: number | null;
}

export interface RoundTx {
  hash: string;
  kind: "purchase" | "distribution";
  url: string | null;
}

export interface RoundSummary {
  number: number;
  startedAt: string;
  endedAt: string;
  totalUsd: number | null;
  /** USD value uses a later price (no snapshot near the round). */
  estimated: boolean;
  recipients: number;
  status: "completed" | "in_progress" | "partial";
  txUrl: string | null;
  txHash: string | null;
}

export interface RoundDetail extends RoundSummary {
  tokens: RoundTokenDetail[];
  txs: RoundTx[];
  potSymbol: string;
}

export interface HistoryData {
  rounds: RoundSummary[];
  page: number;
  pageSize: number;
  total: number;
}

export interface ChartPoint {
  date: string; // YYYY-MM-DD (UTC)
  usd: number;
}

export interface WalletTokenRewards {
  symbol: BasketSymbol;
  amount: string;
  usdAtDistribution: number | null;
  usdNow: number | null;
  amount24h: string;
}

export interface WalletHistoryItem {
  round: number | null;
  at: string;
  symbol: BasketSymbol;
  amount: string;
  usd: number | null;
  txHash: string;
  txUrl: string | null;
}

export interface WalletData {
  address: string;
  elxBalance: string | null;
  eligible: boolean | null;
  eligibilityReason: string | null;
  shareOfEligibleSupply: number | null;
  lifetimeUsd: number | null;
  usd24h: number | null;
  estimatedNextUsd: number | null;
  distributionsReceived: number;
  tokens: WalletTokenRewards[];
  history: WalletHistoryItem[];
}

export interface MarketData {
  pairLabel: string | null;
  pairUrl: string | null;
  priceUsd: number | null;
  marketCapUsd: number | null;
  volume24hUsd: number | null;
  priceChange24h: number | null;
  liquidityUsd: number | null;
  holders: number | null;
}

/** Non-secret configuration passed from the server to client components. */
export interface PublicConfig {
  mode: "prelaunch" | "live" | "demo";
  elxAddress: string | null;
  tradeUrl: string | null;
  xUrl: string;
  explorerUrl: string | null;
  tradingFeeBps: number | null;
  intervalSeconds: number | null;
  minHolding: string | null;
  potSymbol: string;
  basket: { symbol: BasketSymbol; name: string; allocationBps: number; address: string | null }[];
}
