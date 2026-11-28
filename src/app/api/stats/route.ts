import { demo } from "@/lib/demo/data";
import { json, resolve } from "@/lib/services/common";
import { getStats } from "@/lib/services/rewards";

export const dynamic = "force-dynamic";

export async function GET() {
  return json(await resolve({ live: getStats, demo: demo.stats, indexed: true }));
}
