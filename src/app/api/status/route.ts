import { NextResponse } from "next/server";
import { allocationTotalBps, config, missingLiveConfig } from "@/config/site";
import { indexerFreshness } from "@/lib/services/common";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Operational status: mode, missing configuration and indexer freshness. No secrets. */
export async function GET() {
  const live = config.mode === "live";
  return NextResponse.json(
    {
      mode: config.mode,
      missing: live ? missingLiveConfig() : [],
      allocationTotalBps: allocationTotalBps(),
      store: live ? getStore().kind : null,
      indexer: live ? await indexerFreshness() : null,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
