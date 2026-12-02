import "server-only";
import { config } from "@/config/site";
import { getStore } from "@/lib/store";
import { runIndexer } from "./indexer";

let inflight: Promise<unknown> | null = null;
let lastStart = 0;
// True from the moment this instance starts indexing an empty store until that
// first full catch-up (including round building) has finished.
let backfilling = false;
let checkedEmpty = false;

/** The indexing run in progress, if any (to keep it alive after a response). */
export const currentRun = () => inflight;

/** Whether this server instance is still building its first copy of the index. */
export const isBackfilling = () => backfilling;

/**
 * Keeps the index fresh without a separate worker: API requests trigger an
 * incremental run at most every INDEXER_ON_DEMAND_SECONDS. Concurrent
 * requests share one run; a request waits at most `maxWaitMs` and then
 * serves whatever is already indexed.
 */
export async function ensureIndexed(maxWaitMs = 12_000): Promise<void> {
  if (config.mode !== "live" || !config.indexer.onDemand) return;
  if (!checkedEmpty) {
    checkedEmpty = true;
    backfilling = !(await getStore().getState().catch(() => null));
  }
  if (!inflight && Date.now() - lastStart >= config.indexer.onDemandSeconds * 1000) {
    lastStart = Date.now();
    inflight = (async () => {
      // Keep going until caught up with the chain head, then rounds are complete.
      for (let i = 0; i < 20; i++) {
        const r = await runIndexer();
        if (!r.ok || r.caughtUp !== false) break;
      }
    })()
      .then(() => (backfilling = false))
      .catch((e) => console.warn("[indexer:on-demand]", (e as Error).message))
      .finally(() => (inflight = null));
  }
  if (!inflight) return;
  // On a cold instance with an empty index, wait longer for the first backfill.
  await Promise.race([inflight, new Promise((r) => setTimeout(r, backfilling ? 25_000 : maxWaitMs))]);
}
