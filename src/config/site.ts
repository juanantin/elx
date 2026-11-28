import "server-only";
import { getAddress, isAddress, type Address } from "viem";
import { DEPLOYMENT } from "./deployment";
import { BASKET, type BasketSymbol } from "./tokens";

/**
 * Centralized configuration. Each key is read from the environment first,
 * then from the verified deployment values in ./deployment.ts.
 * See `.env.example` for documentation of every key.
 */

export type SiteMode = "prelaunch" | "live" | "demo";

export interface BasketToken {
  symbol: BasketSymbol;
  name: string;
  address: Address | null;
  decimals: number;
  allocationBps: number;
}

export interface PotAsset {
  /** "native" for the chain gas token, otherwise an ERC-20 address. */
  kind: "native" | "erc20";
  address: Address | null;
  /** Address used to look up a USD price (wrapped token for native). */
  priceAddress: Address | null;
  symbol: string;
  decimals: number;
}

const env = (k: string): string | undefined => {
  const v = process.env[k] ?? DEPLOYMENT[k];
  return v && v.trim() !== "" ? v.trim() : undefined;
};

const addr = (k: string): Address | null => {
  const v = env(k);
  return v && isAddress(v) ? getAddress(v) : null;
};

const addrList = (k: string): Address[] =>
  (env(k) ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => isAddress(s))
    .map((s) => getAddress(s));

const int = (k: string, fallback: number | null): number | null => {
  const v = env(k);
  if (v == null) return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

function readMode(): SiteMode {
  const m = env("SITE_MODE");
  return m === "live" || m === "demo" ? m : "prelaunch";
}

function readBasket(): BasketToken[] {
  return BASKET.map((t) => ({
    symbol: t.symbol,
    name: t.name,
    address: addr(t.addressEnv),
    decimals: int(t.decimalsEnv, 18) ?? 18,
    allocationBps: int(t.allocationEnv, 2000) ?? 2000,
  }));
}

function readPot(): PotAsset {
  const raw = env("POT_ASSET_ADDRESS") ?? "native";
  const isNative = raw.toLowerCase() === "native";
  return {
    kind: isNative ? "native" : "erc20",
    address: isNative ? null : addr("POT_ASSET_ADDRESS"),
    priceAddress: addr("POT_ASSET_PRICE_ADDRESS") ?? (isNative ? null : addr("POT_ASSET_ADDRESS")),
    symbol: env("POT_ASSET_SYMBOL") ?? (isNative ? env("NATIVE_SYMBOL") ?? "" : ""),
    decimals: int("POT_ASSET_DECIMALS", 18) ?? 18,
  };
}

export const config = {
  mode: readMode(),
  siteUrl: env("SITE_URL") ?? "http://localhost:3000",
  xUrl: env("X_URL") ?? "https://x.com/elysium_index",

  chain: {
    id: int("CHAIN_ID", null),
    name: env("CHAIN_NAME") ?? "Elysium",
    rpcUrl: env("RPC_URL") ?? null,
    nativeSymbol: env("NATIVE_SYMBOL") ?? "",
    explorerUrl: env("EXPLORER_URL")?.replace(/\/$/, "") ?? null,
    /** Optional Blockscout-compatible API base (…/api/v2) for holder counts. */
    explorerApiUrl: env("EXPLORER_API_URL")?.replace(/\/$/, "") ?? null,
  },

  elx: {
    address: addr("ELX_ADDRESS"),
    decimals: int("ELX_DECIMALS", 18) ?? 18,
    tradeUrl: env("ELX_TRADE_URL") ?? null,
    deploymentBlock: int("ELX_DEPLOYMENT_BLOCK", null),
    /** Optional specific DEX pair to use for market data (e.g. ELX/KNTQ). */
    marketPairAddress: env("ELX_MARKET_PAIR_ADDRESS") ?? null,
    dexscreenerChainId: env("DEXSCREENER_CHAIN_ID") ?? "elysium",
  },

  rewards: {
    /** Address(es) holding the reward pot (fee collector, distributor). */
    feeCollectors: addrList("FEE_COLLECTOR_ADDRESS"),
    /** One or more addresses that send reward tokens to holders. */
    distributors: addrList("DISTRIBUTOR_ADDRESSES"),
    tradingFeeBps: int("TRADING_FEE_BPS", null),
    /** Seconds between distributions, if the system runs on a fixed schedule. */
    intervalSeconds: int("DISTRIBUTION_INTERVAL_SECONDS", null),
    /**
     * Optional view function on the distributor contract that returns the
     * next distribution unix timestamp, e.g. "nextDistributionTime()".
     * When set, the countdown reads the chain instead of the schedule.
     */
    nextTimeFunction: env("DISTRIBUTOR_NEXT_TIME_FUNCTION") ?? null,
    /** Minimum $ELX balance (whole tokens) to be eligible. */
    minHolding: env("MIN_ELIGIBLE_HOLDING") ?? null,
    /** Optional distributor view, e.g. "excluded(address)", that decides eligibility on-chain. */
    excludedFunction: env("DISTRIBUTOR_EXCLUDED_FUNCTION") ?? null,
    excludedWallets: addrList("EXCLUDED_WALLETS"),
    pot: readPot(),
    basket: readBasket(),
  },

  indexer: {
    confirmations: int("INDEXER_CONFIRMATIONS", 5) ?? 5,
    reorgDepth: int("INDEXER_REORG_DEPTH", 64) ?? 64,
    maxBlockRange: int("INDEXER_MAX_BLOCK_RANGE", 5000) ?? 5000,
    maxBlocksPerRun: int("INDEXER_MAX_BLOCKS_PER_RUN", 200000) ?? 200000,
    /** Payout txs further apart than this start a new round. */
    roundGapSeconds: int("ROUND_GAP_SECONDS", 600) ?? 600,
    /** Price snapshots further than this from a round are not used. */
    priceToleranceSeconds: int("PRICE_TOLERANCE_SECONDS", 3600) ?? 3600,
    cronSecret: env("CRON_SECRET") ?? null,
    /** Payout transfers below this raw amount are dust (rounding sweeps), not rewards. */
    dustWei: BigInt(env("INDEXER_DUST_WEI") ?? "1000000000"),
    /**
     * Index on demand from API requests. Defaults to on when no Supabase is
     * configured (local file / serverless /tmp storage).
     */
    onDemand: (env("INDEXER_ON_DEMAND") ?? (env("SUPABASE_URL") ? "false" : "true")) === "true",
    onDemandSeconds: int("INDEXER_ON_DEMAND_SECONDS", 60) ?? 60,
  },

  supabase: {
    url: env("SUPABASE_URL") ?? null,
    serviceRoleKey: env("SUPABASE_SERVICE_ROLE_KEY") ?? null,
  },

  /** Seconds after which dashboard data is shown as stale. */
  staleAfterSeconds: int("STALE_AFTER_SECONDS", 900) ?? 900,
} as const;

export type Config = typeof config;

/** Keys that must be set before live data can be shown. */
export function missingLiveConfig(): string[] {
  const missing: string[] = [];
  if (!config.chain.rpcUrl) missing.push("RPC_URL");
  if (!config.chain.id) missing.push("CHAIN_ID");
  if (!config.elx.address) missing.push("ELX_ADDRESS");
  if (config.elx.deploymentBlock == null) missing.push("ELX_DEPLOYMENT_BLOCK");
  if (!config.rewards.distributors.length) missing.push("DISTRIBUTOR_ADDRESSES");
  for (const t of BASKET) {
    if (!config.rewards.basket.find((b) => b.symbol === t.symbol)?.address) missing.push(t.addressEnv);
  }
  return missing;
}

export function allocationTotalBps(): number {
  return config.rewards.basket.reduce((s, t) => s + t.allocationBps, 0);
}

export const explorerTx = (hash: string) =>
  config.chain.explorerUrl ? `${config.chain.explorerUrl}/tx/${hash}` : null;
export const explorerAddress = (a: string) =>
  config.chain.explorerUrl ? `${config.chain.explorerUrl}/address/${a}` : null;
