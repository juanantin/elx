import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { BasketSymbol } from "@/lib/types";
import type {
  DistributionTx,
  IndexerState,
  PayoutRow,
  PurchaseTx,
  RoundRecord,
  Store,
} from "./types";

/**
 * Local JSON-file store for development and self-hosting on a persistent
 * disk. Not suitable for Vercel (ephemeral filesystem) — use Supabase there.
 */
interface FileData {
  state: IndexerState | null;
  payouts: PayoutRow[];
  dist: DistributionTx[];
  purchases: PurchaseTx[];
  rounds: RoundRecord[];
  recipients: Record<string, number>; // address -> first block
  prices: { ts: number; symbol: string; price: number }[];
}

const empty = (): FileData => ({
  state: null,
  payouts: [],
  dist: [],
  purchases: [],
  rounds: [],
  recipients: {},
  prices: [],
});

export class FileStore implements Store {
  readonly kind = "file" as const;
  private data: FileData | null = null;
  private file: string;

  constructor(dir = path.join(process.cwd(), ".data")) {
    this.file = path.join(dir, "index.json");
  }

  private async load(): Promise<FileData> {
    if (this.data) return this.data;
    try {
      this.data = { ...empty(), ...JSON.parse(await fs.readFile(this.file, "utf8")) };
    } catch {
      this.data = empty();
    }
    return this.data!;
  }

  private async save() {
    await fs.mkdir(path.dirname(this.file), { recursive: true });
    const tmp = this.file + ".tmp";
    await fs.writeFile(tmp, JSON.stringify(this.data));
    await fs.rename(tmp, this.file);
  }

  async getState() {
    return (await this.load()).state;
  }
  async setState(s: IndexerState) {
    (await this.load()).state = s;
    await this.save();
  }

  async savePayouts(rows: PayoutRow[]) {
    const d = await this.load();
    const seen = new Set(d.payouts.map((p) => `${p.txHash}:${p.logIndex}`));
    for (const r of rows) if (!seen.has(`${r.txHash}:${r.logIndex}`)) d.payouts.push(r);
    await this.save();
  }

  async saveDistributionTxs(txs: DistributionTx[]) {
    const d = await this.load();
    const idx = new Map(d.dist.map((t, i) => [t.txHash, i]));
    for (const t of txs) {
      const i = idx.get(t.txHash);
      if (i == null) d.dist.push(t);
      else d.dist[i] = { ...t, roundNumber: d.dist[i].roundNumber ?? t.roundNumber };
    }
    await this.save();
  }

  async savePurchaseTxs(txs: PurchaseTx[]) {
    const d = await this.load();
    const idx = new Map(d.purchases.map((t, i) => [t.txHash, i]));
    for (const t of txs) {
      const i = idx.get(t.txHash);
      if (i == null) d.purchases.push(t);
      else d.purchases[i] = { ...t, roundNumber: d.purchases[i].roundNumber ?? t.roundNumber };
    }
    await this.save();
  }

  async getOpenDistributionTxs() {
    return (await this.load()).dist.filter((t) => t.roundNumber == null);
  }
  async getOpenPurchaseTxs() {
    return (await this.load()).purchases.filter((t) => t.roundNumber == null);
  }
  async getDistributionTxs(hashes: string[]) {
    const set = new Set(hashes);
    return (await this.load()).dist.filter((t) => set.has(t.txHash));
  }

  async saveRound(r: RoundRecord) {
    const d = await this.load();
    d.rounds = d.rounds.filter((x) => x.number !== r.number);
    d.rounds.push(r);
    d.rounds.sort((a, b) => a.number - b.number);
    const hashes = new Set(r.txs.map((t) => t.hash));
    for (const t of d.dist) if (hashes.has(t.txHash)) t.roundNumber = r.number;
    for (const t of d.purchases) if (hashes.has(t.txHash)) t.roundNumber = r.number;
    await this.save();
  }

  async getLastRound() {
    const r = (await this.load()).rounds;
    return r.length ? r[r.length - 1] : null;
  }
  async countRounds() {
    return (await this.load()).rounds.length;
  }
  async listRounds(offset: number, limit: number) {
    const r = [...(await this.load()).rounds].reverse();
    return r.slice(offset, offset + limit);
  }
  async getRound(n: number) {
    return (await this.load()).rounds.find((r) => r.number === n) ?? null;
  }
  async roundsSince(unix: number) {
    return (await this.load()).rounds.filter((r) => r.endedAt >= unix);
  }

  async addRecipients(addrs: string[], block: number) {
    const d = await this.load();
    for (const a of addrs) if (d.recipients[a] == null) d.recipients[a] = block;
    await this.save();
  }
  async countRecipients() {
    return Object.keys((await this.load()).recipients).length;
  }

  async walletPayouts(address: string) {
    const a = address.toLowerCase();
    return (await this.load()).payouts.filter((p) => p.recipient === a);
  }

  async distinctRecipients(txHashes: string[]) {
    const set = new Set(txHashes);
    return new Set((await this.load()).payouts.filter((p) => set.has(p.txHash)).map((p) => p.recipient)).size;
  }

  async savePrices(ts: number, prices: Partial<Record<BasketSymbol | "POT", number>>) {
    const d = await this.load();
    for (const [symbol, price] of Object.entries(prices)) {
      if (price != null) d.prices.push({ ts, symbol, price });
    }
    // keep the file bounded: ~90 days of 5-minute snapshots for 6 assets
    if (d.prices.length > 160_000) d.prices = d.prices.slice(-160_000);
    await this.save();
  }

  async nearestPrice(symbol: BasketSymbol | "POT", ts: number, tol: number) {
    let best: { d: number; p: number } | null = null;
    for (const p of (await this.load()).prices) {
      if (p.symbol !== symbol) continue;
      const dist = Math.abs(p.ts - ts);
      if (dist <= tol && (!best || dist < best.d)) best = { d: dist, p: p.price };
    }
    return best?.p ?? null;
  }

  async rollback(block: number) {
    const d = await this.load();
    const dropped = new Set(d.rounds.filter((r) => r.lastBlock >= block).map((r) => r.number));
    d.rounds = d.rounds.filter((r) => !dropped.has(r.number));
    d.payouts = d.payouts.filter((p) => p.blockNumber < block);
    d.dist = d.dist
      .filter((t) => t.blockNumber < block)
      .map((t) => (t.roundNumber != null && dropped.has(t.roundNumber) ? { ...t, roundNumber: null } : t));
    d.purchases = d.purchases
      .filter((t) => t.blockNumber < block)
      .map((t) => (t.roundNumber != null && dropped.has(t.roundNumber) ? { ...t, roundNumber: null } : t));
    for (const [a, b] of Object.entries(d.recipients)) if (b >= block) delete d.recipients[a];
    await this.save();
  }
}
