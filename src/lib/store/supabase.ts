import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { BasketSymbol } from "@/lib/types";
import type {
  DistributionTx,
  IndexerState,
  PayoutRow,
  PurchaseTx,
  RoundRecord,
  Store,
} from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

function check<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(`supabase: ${r.error.message}`);
  return r.data;
}

const toRound = (r: Row): RoundRecord => ({
  number: r.number,
  startedAt: Number(r.started_at),
  endedAt: Number(r.ended_at),
  firstBlock: Number(r.first_block),
  lastBlock: Number(r.last_block),
  recipients: r.recipients,
  totalUsd: r.total_usd,
  priceEstimated: !!r.price_estimated,
  spent: r.spent,
  spentUsd: r.spent_usd,
  tokens: r.tokens,
  txs: r.txs,
});

const toDist = (r: Row): DistributionTx => ({
  txHash: r.tx_hash,
  blockNumber: Number(r.block_number),
  blockTime: Number(r.block_time),
  roundNumber: r.round_number,
  tokens: r.tokens,
});

const toPurchase = (r: Row): PurchaseTx => ({
  txHash: r.tx_hash,
  blockNumber: Number(r.block_number),
  blockTime: Number(r.block_time),
  roundNumber: r.round_number,
  spent: r.spent,
  tokens: r.tokens,
});

const CHUNK = 500;
const chunks = <T,>(a: T[]) => Array.from({ length: Math.ceil(a.length / CHUNK) }, (_, i) => a.slice(i * CHUNK, (i + 1) * CHUNK));

export class SupabaseStore implements Store {
  readonly kind = "supabase" as const;
  private db: SupabaseClient;

  constructor(url: string, key: string) {
    this.db = createClient(url, key, { auth: { persistSession: false } });
  }

  async getState(): Promise<IndexerState | null> {
    const r = check(await this.db.from("indexer_state").select("*").eq("id", 1).maybeSingle()) as Row | null;
    return r ? { lastBlock: Number(r.last_block), lastBlockHash: r.last_block_hash, updatedAt: Number(r.updated_at) } : null;
  }
  async setState(s: IndexerState) {
    check(await this.db.from("indexer_state").upsert({ id: 1, last_block: s.lastBlock, last_block_hash: s.lastBlockHash, updated_at: s.updatedAt }));
  }

  async savePayouts(rows: PayoutRow[]) {
    for (const c of chunks(rows)) {
      check(
        await this.db.from("payouts").upsert(
          c.map((p) => ({ tx_hash: p.txHash, log_index: p.logIndex, block_number: p.blockNumber, block_time: p.blockTime, token: p.token, recipient: p.recipient, amount: p.amount })),
          { onConflict: "tx_hash,log_index", ignoreDuplicates: true },
        ),
      );
    }
  }

  async saveDistributionTxs(txs: DistributionTx[]) {
    for (const c of chunks(txs)) {
      check(
        await this.db.from("distribution_txs").upsert(
          c.map((t) => ({ tx_hash: t.txHash, block_number: t.blockNumber, block_time: t.blockTime, tokens: t.tokens })),
          { onConflict: "tx_hash", ignoreDuplicates: true },
        ),
      );
    }
  }

  async savePurchaseTxs(txs: PurchaseTx[]) {
    for (const c of chunks(txs)) {
      check(
        await this.db.from("purchase_txs").upsert(
          c.map((t) => ({ tx_hash: t.txHash, block_number: t.blockNumber, block_time: t.blockTime, spent: t.spent, tokens: t.tokens })),
          { onConflict: "tx_hash", ignoreDuplicates: true },
        ),
      );
    }
  }

  async getOpenDistributionTxs() {
    return (check(await this.db.from("distribution_txs").select("*").is("round_number", null).order("block_number")) as Row[]).map(toDist);
  }
  async getOpenPurchaseTxs() {
    return (check(await this.db.from("purchase_txs").select("*").is("round_number", null).order("block_number")) as Row[]).map(toPurchase);
  }
  async getDistributionTxs(hashes: string[]) {
    const out: DistributionTx[] = [];
    for (const c of chunks(hashes)) {
      out.push(...(check(await this.db.from("distribution_txs").select("*").in("tx_hash", c)) as Row[]).map(toDist));
    }
    return out;
  }

  async saveRound(r: RoundRecord) {
    check(
      await this.db.from("rounds").upsert({
        number: r.number,
        started_at: r.startedAt,
        ended_at: r.endedAt,
        first_block: r.firstBlock,
        last_block: r.lastBlock,
        recipients: r.recipients,
        total_usd: r.totalUsd,
        price_estimated: !!r.priceEstimated,
        spent: r.spent,
        spent_usd: r.spentUsd,
        tokens: r.tokens,
        txs: r.txs,
      }),
    );
    const dist = r.txs.filter((t) => t.kind === "distribution").map((t) => t.hash);
    const buys = r.txs.filter((t) => t.kind === "purchase").map((t) => t.hash);
    for (const c of chunks(dist)) check(await this.db.from("distribution_txs").update({ round_number: r.number }).in("tx_hash", c));
    for (const c of chunks(buys)) check(await this.db.from("purchase_txs").update({ round_number: r.number }).in("tx_hash", c));
  }

  async getLastRound() {
    const r = check(await this.db.from("rounds").select("*").order("number", { ascending: false }).limit(1).maybeSingle()) as Row | null;
    return r ? toRound(r) : null;
  }
  async countRounds() {
    const r = await this.db.from("rounds").select("number", { count: "exact", head: true });
    if (r.error) throw new Error(r.error.message);
    return r.count ?? 0;
  }
  async listRounds(offset: number, limit: number) {
    return (check(await this.db.from("rounds").select("*").order("number", { ascending: false }).range(offset, offset + limit - 1)) as Row[]).map(toRound);
  }
  async getRound(n: number) {
    const r = check(await this.db.from("rounds").select("*").eq("number", n).maybeSingle()) as Row | null;
    return r ? toRound(r) : null;
  }
  async roundsSince(unix: number) {
    const out: RoundRecord[] = [];
    for (let from = 0; ; from += 1000) {
      const rows = check(await this.db.from("rounds").select("*").gte("ended_at", unix).order("number").range(from, from + 999)) as Row[];
      out.push(...rows.map(toRound));
      if (rows.length < 1000) break;
    }
    return out;
  }

  async addRecipients(addrs: string[], block: number) {
    for (const c of chunks(addrs)) {
      check(await this.db.from("recipients").upsert(c.map((a) => ({ address: a, first_block: block })), { onConflict: "address", ignoreDuplicates: true }));
    }
  }
  async countRecipients() {
    const r = await this.db.from("recipients").select("address", { count: "exact", head: true });
    if (r.error) throw new Error(r.error.message);
    return r.count ?? 0;
  }

  async walletPayouts(address: string) {
    const rows = check(
      await this.db.from("payouts").select("*").eq("recipient", address.toLowerCase()).order("block_time", { ascending: false }).limit(5000),
    ) as Row[];
    return rows.map((p) => ({
      txHash: p.tx_hash,
      logIndex: p.log_index,
      blockNumber: Number(p.block_number),
      blockTime: Number(p.block_time),
      token: p.token,
      recipient: p.recipient,
      amount: p.amount,
    }));
  }

  async distinctRecipients(txHashes: string[]) {
    const seen = new Set<string>();
    for (const c of chunks(txHashes)) {
      for (let from = 0; ; from += 1000) {
        const rows = check(await this.db.from("payouts").select("recipient").in("tx_hash", c).range(from, from + 999)) as Row[];
        rows.forEach((r) => seen.add(r.recipient));
        if (rows.length < 1000) break;
      }
    }
    return seen.size;
  }

  async savePrices(ts: number, prices: Partial<Record<BasketSymbol | "POT", number>>) {
    const rows = Object.entries(prices)
      .filter(([, p]) => p != null)
      .map(([symbol, price]) => ({ symbol, ts, price }));
    if (rows.length) check(await this.db.from("price_snapshots").upsert(rows, { onConflict: "symbol,ts", ignoreDuplicates: true }));
  }

  async nearestPrice(symbol: BasketSymbol | "POT", ts: number, tol: number) {
    const [before, after] = await Promise.all([
      this.db.from("price_snapshots").select("ts,price").eq("symbol", symbol).lte("ts", ts).gte("ts", ts - tol).order("ts", { ascending: false }).limit(1),
      this.db.from("price_snapshots").select("ts,price").eq("symbol", symbol).gte("ts", ts).lte("ts", ts + tol).order("ts").limit(1),
    ]);
    const cands = [...(check(before) as Row[]), ...(check(after) as Row[])];
    if (!cands.length) return null;
    cands.sort((a, b) => Math.abs(Number(a.ts) - ts) - Math.abs(Number(b.ts) - ts));
    return Number(cands[0].price);
  }

  async rollback(block: number) {
    check(await this.db.rpc("rollback_from", { p_block: block }));
  }
}
