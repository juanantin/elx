import { NextResponse } from "next/server";
import { getAddress, isAddress } from "viem";
import { demo } from "@/lib/demo/data";
import { json, resolve } from "@/lib/services/common";
import { getWallet } from "@/lib/services/wallet";

export const dynamic = "force-dynamic";
// Room for a cold-start chain backfill on serverless hosts.
export const maxDuration = 60;

export async function GET(_req: Request, ctx: { params: Promise<{ address: string }> }) {
  const { address } = await ctx.params;
  if (!isAddress(address)) {
    return NextResponse.json({ status: "error", data: null, updatedAt: null, stale: false, message: "Invalid address" }, { status: 400 });
  }
  const a = getAddress(address);
  return json(await resolve({ live: () => getWallet(a), demo: () => demo.wallet(a), indexed: true }), 15);
}
