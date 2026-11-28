import "server-only";
import { config } from "@/config/site";
import { getStore } from "@/lib/store";
import { runIndexer } from "./indexer";

let inflight: Promise<unknown> | null = null;
let lastStart = 0;

/**
 * Keeps the index fresh without a separate worker: API requests trigger an
 * incremental run at most every INDEXER_ON_DEMAND_SECONDS. Concurrent
 * requests share one run; a request waits at most `maxWaitMs` and then
 * serves whatever is already indexed.
 */
export async function ensureIndexed(maxWaitMs = 12_000): Promise<void> {
  if (config.mode !== "live" || !config.indexer.onDemand) return;
  if (!inflight && Date.now() - lastStart >= config.indexer.onDemandSeconds * 1000) {
    lastStart = Date.now();
    inflight = runIndexer()
      .catch((e) => console.warn("[indexer:on-demand]", (e as Error).message))
      .finally(() => (inflight = null));
  }
  if (!inflight) return;
  // On a cold instance with an empty index, wait longer for the first backfill.
  const empty = !(await getStore().getState().catch(() => null));
  await Promise.race([inflight, new Promise((r) => setTimeout(r, empty ? 25_000 : maxWaitMs))]);
}
