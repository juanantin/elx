import { demo } from "@/lib/demo/data";
import { json, resolve } from "@/lib/services/common";
import { getChart } from "@/lib/services/rewards";

export const dynamic = "force-dynamic";

export async function GET() {
  return json(await resolve({ live: getChart, demo: demo.chart, indexed: true }), 60);
}
