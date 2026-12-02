import type { NextRequest } from "next/server";
import { demo } from "@/lib/demo/data";
import { json, resolve } from "@/lib/services/common";
import { getHistory, getRoundDetail } from "@/lib/services/rewards";

export const dynamic = "force-dynamic";
// Room for a cold-start chain backfill on serverless hosts.
export const maxDuration = 60;

/**
 * GET /api/rewards/history?page=1&pageSize=10  -> paginated rounds
 * GET /api/rewards/history?round=628            -> one round with full breakdown
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const round = Number(sp.get("round"));
  if (Number.isInteger(round) && round > 0) {
    return json(await resolve({ live: () => getRoundDetail(round), demo: () => demo.round(round), indexed: true }), 60);
  }
  const page = Math.max(1, Math.floor(Number(sp.get("page")) || 1));
  const pageSize = Math.min(100, Math.max(1, Math.floor(Number(sp.get("pageSize")) || 10)));
  return json(await resolve({ live: () => getHistory(page, pageSize), demo: () => demo.history(page, pageSize), indexed: true }), 15);
}
