import "server-only";
import { config } from "@/config/site";
import type { Store } from "@/lib/store";
import type { DistributionTx, PurchaseTx, RoundRecord, RoundTokenRecord } from "@/lib/store/types";
import type { BasketSymbol } from "@/lib/types";
import { rawToNumber } from "@/lib/units";

/**
 * Groups unassigned payout transactions into rounds.
 *
 * A distribution round may span several transactions (batched transfers per
 * token, or per holder range). Consecutive payout txs whose timestamps are
 * within ROUND_GAP_SECONDS of each other belong to the same round. A cluster
 * is only finalized once the chain head is at least ROUND_GAP_SECONDS past
 * its last tx — until then the round is still in progress.
 */
export function clusterTxs(txs: DistributionTx[], gap: number): DistributionTx[][] {
  const sorted = [...txs].sort((a, b) => a.blockNumber - b.blockNumber || a.blockTime - b.blockTime);
  const clusters: DistributionTx[][] = [];
  for (const t of sorted) {
    const last = clusters[clusters.length - 1];
    if (last && t.blockTime - last[last.length - 1].blockTime <= gap) last.push(t);
    else clusters.push([t]);
  }
  return clusters;
}

const add = (a: string | null | undefined, b: string | null | undefined) =>
  a == null && b == null ? null : (BigInt(a ?? "0") + BigInt(b ?? "0")).toString();

export async function buildRounds(store: Store, headTime: number): Promise<number> {
  const gap = config.indexer.roundGapSeconds;
  const tol = config.indexer.priceToleranceSeconds;
  const open = await store.getOpenDistributionTxs();
  if (!open.length) return 0;
  const clusters = clusterTxs(open, gap);
  let purchases: PurchaseTx[] = (await store.getOpenPurchaseTxs()).sort((a, b) => a.blockNumber - b.blockNumber);
  let next = ((await store.getLastRound())?.number ?? 0) + 1;
  let created = 0;

  for (const cluster of clusters) {
    const last = cluster[cluster.length - 1];
    if (headTime - last.blockTime <= gap) break; // still in progress

    const ownPurchases = purchases.filter((p) => p.blockNumber <= last.blockNumber);
    purchases = purchases.filter((p) => p.blockNumber > last.blockNumber);

    const tokens: RoundTokenRecord[] = [];
    for (const t of config.rewards.basket) {
      let distributed: string | null = null;
      let recipients = 0;
      for (const tx of cluster) {
        const e = tx.tokens[t.symbol];
        if (e) {
          distributed = add(distributed, e.amount);
          recipients += e.recipients; // batched payout txs cover disjoint holder sets
        }
      }
      let purchased: string | null = null;
      let spent: string | null = null;
      for (const p of ownPurchases) {
        if (p.tokens[t.symbol]) {
          purchased = add(purchased, p.tokens[t.symbol]);
          // Spend is attributable to a token only for single-token purchase txs.
          if (Object.keys(p.tokens).length === 1) spent = add(spent, p.spent);
        }
      }
      if (distributed == null && purchased == null) continue;
      let priceUsd = await store.nearestPrice(t.symbol as BasketSymbol, last.blockTime, tol);
      let priceEstimated = false;
      if (priceUsd == null) {
        // History indexed before price snapshots existed: use the closest
        // later snapshot (normally the current price) and flag it.
        priceUsd = await store.nearestPrice(t.symbol as BasketSymbol, last.blockTime, 10 * 365 * 86_400);
        priceEstimated = priceUsd != null;
      }
      const usd = distributed != null && priceUsd != null ? rawToNumber(distributed, t.decimals) * priceUsd : null;
      tokens.push({ symbol: t.symbol, distributed: distributed ?? "0", purchased, spent, recipients, priceUsd, usd, priceEstimated });
    }

    const distributedTokens = tokens.filter((t) => t.distributed !== "0");
    const totalUsd = distributedTokens.every((t) => t.usd != null)
      ? distributedTokens.reduce((s, t) => s + (t.usd ?? 0), 0)
      : null;
    const spentTotal = ownPurchases.reduce<string | null>((s, p) => add(s, p.spent), null);
    const potPrice = spentTotal != null ? (await store.nearestPrice("POT", last.blockTime, tol)) ?? (await store.nearestPrice("POT", last.blockTime, 10 * 365 * 86_400)) : null;
    const spentUsd = spentTotal != null && potPrice != null ? rawToNumber(spentTotal, config.rewards.pot.decimals) * potPrice : null;

    const round: RoundRecord = {
      number: next,
      startedAt: cluster[0].blockTime,
      endedAt: last.blockTime,
      firstBlock: Math.min(cluster[0].blockNumber, ...ownPurchases.map((p) => p.blockNumber)),
      lastBlock: last.blockNumber,
      recipients: await store.distinctRecipients(cluster.map((c) => c.txHash)),
      totalUsd,
      priceEstimated: tokens.some((t) => t.priceEstimated),
      spent: spentTotal,
      spentUsd,
      tokens,
      txs: [
        ...ownPurchases.map((p) => ({ hash: p.txHash, kind: "purchase" as const })),
        ...cluster.map((c) => ({ hash: c.txHash, kind: "distribution" as const })),
      ],
    };
    await store.saveRound(round);
    next++;
    created++;
  }
  return created;
}
