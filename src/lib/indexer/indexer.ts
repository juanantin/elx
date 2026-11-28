import "server-only";
import { parseAbiItem, type Address } from "viem";
import { config, missingLiveConfig, type BasketToken } from "@/config/site";
import { getClient, TRANSFER_TOPIC } from "@/lib/chain/client";
import { getPrices } from "@/lib/prices/dexscreener";
import { getStore, type Store } from "@/lib/store";
import type { DistributionTx, PayoutRow, PurchaseTx } from "@/lib/store/types";
import type { BasketSymbol } from "@/lib/types";
import { buildRounds } from "./rounds";

/**
 * Incremental reward indexer.
 *
 * Model (independent of the distributor's internal implementation):
 *  - A PAYOUT is an ERC-20 Transfer of a basket token FROM a configured
 *    distributor address TO any other address. Only these count as rewards,
 *    so unrelated incoming transfers to a wallet are never counted.
 *  - A PURCHASE is a Transfer of a basket token TO a distributor address
 *    from anyone other than a distributor (e.g. a DEX pool during a swap).
 *    Purchases are tracked separately and never counted as distributions.
 *  - Payout transactions close together in time are grouped into a ROUND
 *    (see rounds.ts); purchases since the previous round are attached to it.
 *
 * Safety:
 *  - Only blocks with `INDEXER_CONFIRMATIONS` confirmations are indexed.
 *  - On each run the stored cursor block hash is compared against the chain;
 *    on mismatch the last `INDEXER_REORG_DEPTH` blocks are rolled back.
 *  - Rows are keyed by (tx hash, log index), so re-processing is idempotent.
 *  - getLogs ranges shrink automatically when the RPC rejects them.
 */

const transferEvent = parseAbiItem("event Transfer(address indexed from, address indexed to, uint256 value)");

interface TransferLog {
  address: Address;
  blockNumber: bigint;
  transactionHash: `0x${string}`;
  logIndex: number;
  args: { from: Address; to: Address; value: bigint };
}

export interface IndexResult {
  ok: boolean;
  fromBlock?: number;
  toBlock?: number;
  head?: number;
  payouts?: number;
  purchases?: number;
  roundsCreated?: number;
  caughtUp?: boolean;
  message?: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function withRetry<T>(fn: () => Promise<T>, label: string, tries = 5): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      return await fn();
    } catch (e) {
      lastErr = e;
      const msg = String((e as Error)?.message ?? e);
      // Range/size errors are handled by the caller by shrinking the range.
      if (/block range|too many (logs|results)|response size|query returned more than/i.test(msg)) throw e;
      const rateLimited = /rate limit|429|too many requests/i.test(msg);
      await sleep(Math.min(rateLimited ? 30_000 : 8000, (rateLimited ? 2000 : 500) * 2 ** i) + Math.random() * 250);
    }
  }
  throw new Error(`${label} failed: ${String((lastErr as Error)?.message ?? lastErr)}`);
}

function tokenBySymbolAddress(basket: BasketToken[]) {
  const m = new Map<string, BasketToken>();
  for (const t of basket) if (t.address) m.set(t.address.toLowerCase(), t);
  return m;
}

async function getLogsAdaptive(
  args: { address: Address[]; from?: Address[]; to?: Address[] },
  fromBlock: bigint,
  toBlock: bigint,
): Promise<TransferLog[]> {
  const client = getClient();
  try {
    return await withRetry(
      () =>
        client.getLogs({
          address: args.address,
          event: transferEvent,
          args: { from: args.from, to: args.to },
          fromBlock,
          toBlock,
          strict: true,
        }) as unknown as Promise<TransferLog[]>,
      "getLogs",
    );
  } catch (e) {
    const msg = String((e as Error)?.message ?? e);
    if (toBlock <= fromBlock || !/block range|too many (logs|results)|response size|query returned more than/i.test(msg)) throw e;
    const mid = fromBlock + (toBlock - fromBlock) / 2n;
    const a = await getLogsAdaptive(args, fromBlock, mid);
    const b = await getLogsAdaptive(args, mid + 1n, toBlock);
    return [...a, ...b];
  }
}

const timeCache = new Map<bigint, number>();

/** Timestamps for the blocks that contain relevant logs, fetched with bounded concurrency. */
async function blockTimes(blocks: bigint[]): Promise<Map<bigint, number>> {
  const client = getClient();
  const uniq = [...new Set(blocks)].filter((b) => !timeCache.has(b));
  const concurrency = Number(process.env.RPC_CONCURRENCY ?? 4);
  for (let i = 0; i < uniq.length; i += concurrency) {
    const part = uniq.slice(i, i + concurrency);
    const res = await Promise.all(part.map((n) => withRetry(() => client.getBlock({ blockNumber: n }), "getBlock")));
    res.forEach((b, j) => timeCache.set(part[j], Number(b.timestamp)));
  }
  if (timeCache.size > 50_000) timeCache.clear();
  return new Map(blocks.map((b) => [b, timeCache.get(b)!]));
}

/** Pot asset spent in a purchase tx: ERC-20 out of distributor/collector, or native tx value. */
async function spentInTx(hash: `0x${string}`, spenders: Set<string>): Promise<string | null> {
  const client = getClient();
  const pot = config.rewards.pot;
  try {
    if (pot.kind === "erc20" && pot.address) {
      const receipt = await withRetry(() => client.getTransactionReceipt({ hash }), "receipt");
      let sum = 0n;
      for (const l of receipt.logs) {
        if (l.address.toLowerCase() !== pot.address.toLowerCase() || l.topics[0] !== TRANSFER_TOPIC) continue;
        const from = ("0x" + (l.topics[1] ?? "").slice(26)).toLowerCase();
        if (spenders.has(from)) sum += BigInt(l.data);
      }
      return sum > 0n ? sum.toString() : null;
    }
    const tx = await withRetry(() => client.getTransaction({ hash }), "tx");
    return spenders.has(tx.from.toLowerCase()) && tx.value > 0n ? tx.value.toString() : null;
  } catch {
    return null;
  }
}

async function snapshotPrices(store: Store) {
  const basket = config.rewards.basket.filter((t) => t.address);
  const potPriceAddr = config.rewards.pot.priceAddress;
  const addrs = [...basket.map((t) => t.address!), ...(potPriceAddr ? [potPriceAddr] : [])];
  if (!addrs.length) return;
  const prices = await getPrices(addrs);
  const snap: Partial<Record<BasketSymbol | "POT", number>> = {};
  for (const t of basket) {
    const p = prices.get(t.address!.toLowerCase());
    if (p != null) snap[t.symbol] = p;
  }
  if (potPriceAddr) {
    const p = prices.get(potPriceAddr.toLowerCase());
    if (p != null) snap.POT = p;
  }
  // Round to the minute so concurrent runs do not create duplicates.
  await store.savePrices(Math.floor(Date.now() / 60_000) * 60, snap);
}

export async function runIndexer(opts: { maxBlocks?: number } = {}): Promise<IndexResult> {
  const missing = missingLiveConfig();
  if (missing.length) return { ok: false, message: `Missing configuration: ${missing.join(", ")}` };

  const store = getStore();
  const client = getClient();
  const { confirmations, reorgDepth, maxBlockRange } = config.indexer;
  const maxBlocks = opts.maxBlocks ?? config.indexer.maxBlocksPerRun;
  const distributors = config.rewards.distributors;
  const distSet = new Set(distributors.map((a) => a.toLowerCase()));
  const spenders = new Set([...distSet, ...config.rewards.feeCollectors.map((a) => a.toLowerCase())]);
  // Transfers to excluded wallets (routers, pools, protocol contracts) are never holder payouts.
  const excludedSet = new Set(config.rewards.excludedWallets.map((a) => a.toLowerCase()));
  const basket = config.rewards.basket;
  const byAddr = tokenBySymbolAddress(basket);
  const tokenAddrs = basket.map((t) => t.address!).filter(Boolean);

  // Price snapshots are taken every run, independent of block progress.
  try {
    await snapshotPrices(store);
  } catch (e) {
    console.warn("[indexer] price snapshot failed:", (e as Error).message);
  }

  const latest = await withRetry(() => client.getBlockNumber(), "blockNumber");
  const head = latest - BigInt(confirmations);

  // Resume point + reorg check.
  let state = await store.getState();
  let start = BigInt(config.elx.deploymentBlock!);
  if (state) {
    const stored = await withRetry(() => client.getBlock({ blockNumber: BigInt(state!.lastBlock) }), "getBlock");
    if (stored.hash !== state.lastBlockHash) {
      const rewindTo = Math.max(config.elx.deploymentBlock!, state.lastBlock - reorgDepth);
      console.warn(`[indexer] reorg detected at ${state.lastBlock}, rolling back to ${rewindTo}`);
      await store.rollback(rewindTo);
      const prev = await client.getBlock({ blockNumber: BigInt(rewindTo - 1) });
      state = { lastBlock: rewindTo - 1, lastBlockHash: prev.hash!, updatedAt: Date.now() };
      await store.setState(state);
    }
    start = BigInt(state.lastBlock + 1);
  }

  let payoutsCount = 0;
  let purchasesCount = 0;
  const end = head < start + BigInt(maxBlocks) ? head : start + BigInt(maxBlocks) - 1n;

  for (let from = start; from <= end; from += BigInt(maxBlockRange)) {
    const to = from + BigInt(maxBlockRange) - 1n > end ? end : from + BigInt(maxBlockRange) - 1n;

    const [outLogs, inLogs] = await Promise.all([
      getLogsAdaptive({ address: tokenAddrs, from: distributors }, from, to),
      getLogsAdaptive({ address: tokenAddrs, to: distributors }, from, to),
    ]);

    const times = await blockTimes([...outLogs, ...inLogs].map((l) => l.blockNumber));

    // Payouts
    const payouts: PayoutRow[] = [];
    const distAgg = new Map<string, DistributionTx>();
    const recipByTx = new Map<string, Map<BasketSymbol, Set<string>>>();
    for (const l of outLogs) {
      const token = byAddr.get(l.address.toLowerCase());
      const toAddr = l.args.to.toLowerCase();
      if (!token || distSet.has(toAddr) || excludedSet.has(toAddr) || l.args.value < config.indexer.dustWei) continue;
      const time = times.get(l.blockNumber)!;
      payouts.push({
        txHash: l.transactionHash,
        logIndex: l.logIndex,
        blockNumber: Number(l.blockNumber),
        blockTime: time,
        token: token.symbol,
        recipient: toAddr,
        amount: l.args.value.toString(),
      });
      let agg = distAgg.get(l.transactionHash);
      if (!agg) {
        agg = { txHash: l.transactionHash, blockNumber: Number(l.blockNumber), blockTime: time, roundNumber: null, tokens: {} };
        distAgg.set(l.transactionHash, agg);
        recipByTx.set(l.transactionHash, new Map());
      }
      const cur = agg.tokens[token.symbol];
      agg.tokens[token.symbol] = { amount: (BigInt(cur?.amount ?? "0") + l.args.value).toString(), recipients: 0 };
      const rm = recipByTx.get(l.transactionHash)!;
      if (!rm.has(token.symbol)) rm.set(token.symbol, new Set());
      rm.get(token.symbol)!.add(toAddr);
    }
    for (const [hash, agg] of distAgg) {
      for (const [sym, set] of recipByTx.get(hash)!) agg.tokens[sym]!.recipients = set.size;
    }

    // Purchases
    const purchaseAgg = new Map<string, PurchaseTx>();
    for (const l of inLogs) {
      const token = byAddr.get(l.address.toLowerCase());
      if (!token || distSet.has(l.args.from.toLowerCase()) || l.args.value === 0n) continue;
      let agg = purchaseAgg.get(l.transactionHash);
      if (!agg) {
        agg = { txHash: l.transactionHash, blockNumber: Number(l.blockNumber), blockTime: times.get(l.blockNumber)!, roundNumber: null, spent: null, tokens: {} };
        purchaseAgg.set(l.transactionHash, agg);
      }
      agg.tokens[token.symbol] = (BigInt(agg.tokens[token.symbol] ?? "0") + l.args.value).toString();
    }
    for (const p of purchaseAgg.values()) p.spent = await spentInTx(p.txHash as `0x${string}`, spenders);

    if (payouts.length) {
      await store.savePayouts(payouts);
      await store.saveDistributionTxs([...distAgg.values()]);
      await store.addRecipients([...new Set(payouts.map((p) => p.recipient))], Number(from));
    }
    if (purchaseAgg.size) await store.savePurchaseTxs([...purchaseAgg.values()]);
    payoutsCount += payouts.length;
    purchasesCount += purchaseAgg.size;

    const toBlock = await withRetry(() => client.getBlock({ blockNumber: to }), "getBlock");
    state = { lastBlock: Number(to), lastBlockHash: toBlock.hash!, updatedAt: Date.now() };
    await store.setState(state);
  }

  if (state) await store.setState({ ...state, updatedAt: Date.now() });

  const headBlock = await withRetry(() => client.getBlock({ blockNumber: end >= start ? end : head }), "getBlock");
  const roundsCreated = await buildRounds(store, Number(headBlock.timestamp));

  return {
    ok: true,
    fromBlock: Number(start),
    toBlock: Number(end),
    head: Number(head),
    payouts: payoutsCount,
    purchases: purchasesCount,
    roundsCreated,
    caughtUp: end >= head,
  };
}

