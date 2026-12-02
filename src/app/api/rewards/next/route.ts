import { demo } from "@/lib/demo/data";
import { json, resolve } from "@/lib/services/common";
import { getNext } from "@/lib/services/rewards";

export const dynamic = "force-dynamic";
// Room for a cold-start chain backfill on serverless hosts.
export const maxDuration = 60;

export async function GET() {
  return json(await resolve({ live: getNext, demo: demo.next, indexed: true }), 10);
}
