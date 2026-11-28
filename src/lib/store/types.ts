import type { BasketSymbol } from "@/lib/types";

/**
 * Persistence model for indexed reward data. Raw token amounts are stored as
 * base-10 integer strings (never floats) so no precision is ever lost.
 * Times are unix seconds.
 */

export interface IndexerState {
  lastBlock: number;
  lastBlockHash: string;
  updatedAt: number;
}

/** One ERC-20 Transfer from a distributor wallet to a holder. */
export interface PayoutRow {
  txHash: string;
  logIndex: number;
  blockNumber: number;
  blockTime: number;
  token: BasketSymbol;
  recipient: string; // lowercase
  amount: string; // raw integer
}

/** Per-transaction aggregate of payouts, used to build rounds. */
export interface DistributionTx {
  txHash: string;
  blockNumber: number;
  blockTime: number;
  roundNumber: number | null;
  tokens: Partial<Record<BasketSymbol, { amount: string; recipients: number }>>;
}

/** A transaction in which the distributor received basket tokens (a purchase). */
export interface PurchaseTx {
  txHash: string;
  blockNumber: number;
  blockTime: number;
  roundNumber: number | null;
  /** Pot asset spent in this tx (raw), when it can be determined. */
  spent: string | null;
  tokens: Partial<Record<BasketSymbol, string>>; // raw amount received
}

export interface RoundTokenRecord {
  symbol: BasketSymbol;
  distributed: string; // raw
  purchased: string | null; // raw
  spent: string | null; // raw pot asset
  recipients: number;
  priceUsd: number | null; // price at distribution time
  usd: number | null;
  /** True when no snapshot near the round existed and a later price was used. */
  priceEstimated?: boolean;
}

export interface RoundRecord {
  number: number;
  startedAt: number;
  endedAt: number;
  firstBlock: number;
  lastBlock: number;
  recipients: number;
  totalUsd: number | null;
  /** True when any token in the round was valued at a later (estimated) price. */
  priceEstimated?: boolean;
  /** Pot asset spent on purchases for this round (raw) and its USD value. */
  spent: string | null;
  spentUsd: number | null;
  tokens: RoundTokenRecord[];
  txs: { hash: string; kind: "purchase" | "distribution" }[];
}

export interface Store {
  readonly kind: "supabase" | "file";
  getState(): Promise<IndexerState | null>;
  setState(s: IndexerState): Promise<void>;

  /** Insert payouts; duplicates (txHash, logIndex) are ignored. */
  savePayouts(rows: PayoutRow[]): Promise<void>;
  saveDistributionTxs(txs: DistributionTx[]): Promise<void>;
  savePurchaseTxs(txs: PurchaseTx[]): Promise<void>;

  getOpenDistributionTxs(): Promise<DistributionTx[]>;
  getOpenPurchaseTxs(): Promise<PurchaseTx[]>;
  getDistributionTxs(hashes: string[]): Promise<DistributionTx[]>;

  /** Persist a round and mark its transactions as assigned. */
  saveRound(r: RoundRecord): Promise<void>;
  getLastRound(): Promise<RoundRecord | null>;
  countRounds(): Promise<number>;
  listRounds(offset: number, limit: number): Promise<RoundRecord[]>;
  getRound(n: number): Promise<RoundRecord | null>;
  roundsSince(unix: number): Promise<RoundRecord[]>;

  addRecipients(addrs: string[], block: number): Promise<void>;
  countRecipients(): Promise<number>;

  walletPayouts(address: string): Promise<PayoutRow[]>;
  /** Number of distinct recipients across the given distribution txs. */
  distinctRecipients(txHashes: string[]): Promise<number>;

  savePrices(ts: number, prices: Partial<Record<BasketSymbol | "POT", number>>): Promise<void>;
  nearestPrice(symbol: BasketSymbol | "POT", ts: number, toleranceSec: number): Promise<number | null>;

  /** Remove everything at or above `block` (reorg handling). */
  rollback(block: number): Promise<void>;
}
