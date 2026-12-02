import "server-only";
import { after, NextResponse } from "next/server";
import { config, missingLiveConfig } from "@/config/site";
import { currentRun, ensureIndexed, isBackfilling } from "@/lib/indexer/ondemand";
import { getStore } from "@/lib/store";
import type { ApiEnvelope } from "@/lib/types";

export async function indexerFreshness(): Promise<{ updatedAt: string | null; stale: boolean }> {
  try {
    const s = await getStore().getState();
    if (!s) return { updatedAt: null, stale: true };
    const age = (Date.now() - s.updatedAt) / 1000;
    return { updatedAt: new Date(s.updatedAt).toISOString(), stale: age > config.staleAfterSeconds };
  } catch {
    return { updatedAt: null, stale: true };
  }
}

/**
 * Runs the right data path for the current site mode.
 * - prelaunch: no data, never fabricated.
 * - demo: clearly-labeled sample data from lib/demo (development only).
 * - live: real data; reports missing configuration instead of guessing.
 */
export async function resolve<T>(opts: {
  live: () => Promise<T>;
  demo: () => T;
  /** Whether freshness comes from the indexer (vs. a live RPC/API read). */
  indexed?: boolean;
  /** Extra config needed for this endpoint, beyond the core live config. */
  requires?: () => string[];
  /** Set false when the endpoint does not need the full indexer config. */
  core?: boolean;
}): Promise<ApiEnvelope<T>> {
  if (config.mode === "prelaunch") {
    return { status: "prelaunch", data: null, updatedAt: null, stale: false, message: "Awaiting launch" };
  }
  if (config.mode === "demo") {
    return { status: "demo", data: opts.demo(), updatedAt: new Date().toISOString(), stale: false, message: "Demo data — not real" };
  }
  const missing = [...(opts.core === false ? [] : missingLiveConfig()), ...(opts.requires?.() ?? [])];
  if (missing.length) {
    return { status: "unconfigured", data: null, updatedAt: null, stale: false, missing, message: "Live data is not configured yet" };
  }
  try {
    if (opts.indexed) {
      await ensureIndexed();
      // Let an unfinished run keep going after this response is sent (serverless).
      const run = currentRun();
      if (run) after(() => run);
      // A fresh server whose first backfill has not finished yet must not
      // report zeros as if they were real totals.
      if (isBackfilling() || !(await getStore().getState())) {
        return { status: "unavailable", data: null, updatedAt: null, stale: true, message: "Syncing with the chain" };
      }
    }
    const data = await opts.live();
    if (opts.indexed) {
      const f = await indexerFreshness();
      return { status: "ok", data, ...f };
    }
    return { status: "ok", data, updatedAt: new Date().toISOString(), stale: false };
  } catch (e) {
    console.error("[api]", (e as Error).message);
    return { status: "unavailable", data: null, updatedAt: null, stale: true, message: "Data source temporarily unavailable" };
  }
}

export function json<T>(env: ApiEnvelope<T>, sMaxAge = 15) {
  return NextResponse.json(env, {
    headers: {
      "Cache-Control":
        env.status === "ok" || env.status === "demo" || env.status === "prelaunch"
          ? `public, s-maxage=${sMaxAge}, stale-while-revalidate=${sMaxAge * 4}`
          : "no-store",
    },
  });
}
