import { demo } from "@/lib/demo/data";
import { json, resolve } from "@/lib/services/common";
import { getPot, potRequires } from "@/lib/services/rewards";

export const dynamic = "force-dynamic";

export async function GET() {
  return json(await resolve({ live: getPot, demo: demo.pot, requires: potRequires }), 10);
}
