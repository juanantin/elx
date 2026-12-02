import type { NextRequest } from "next/server";
import { demo } from "@/lib/demo/data";
import { json, resolve } from "@/lib/services/common";
import { getBasket } from "@/lib/services/rewards";
import type { RangeKey } from "@/lib/types";

export const dynamic = "force-dynamic";
// Room for a cold-start chain backfill on serverless hosts.
export const maxDuration = 60;
const RANGES: RangeKey[] = ["24h", "7d", "30d", "all"];

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("range") as RangeKey | null;
  const range: RangeKey = q && RANGES.includes(q) ? q : "all";
  return json(await resolve({ live: () => getBasket(range), demo: () => demo.basket(range), indexed: true }), 30);
}
