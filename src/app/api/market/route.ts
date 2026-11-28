import { config } from "@/config/site";
import { demo } from "@/lib/demo/data";
import { json, resolve } from "@/lib/services/common";
import { getMarket } from "@/lib/services/market";

export const dynamic = "force-dynamic";

export async function GET() {
  return json(
    await resolve({
      live: getMarket,
      demo: demo.market,
      core: false,
      requires: () => (config.elx.address ? [] : ["ELX_ADDRESS"]),
    }),
    30,
  );
}
