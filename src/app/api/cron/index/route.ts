import { NextResponse, type NextRequest } from "next/server";
import { config } from "@/config/site";
import { runIndexer } from "@/lib/indexer/indexer";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Incremental indexing entry point, called by Vercel Cron (see vercel.json).
 * Protected by CRON_SECRET: Vercel sends `Authorization: Bearer <CRON_SECRET>`.
 */
export async function GET(req: NextRequest) {
  const secret = config.indexer.cronSecret;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, message: "Unauthorized" }, { status: 401 });
  }
  if (config.mode !== "live") {
    return NextResponse.json({ ok: false, message: `Indexer idle in ${config.mode} mode` });
  }
  try {
    // Keep each serverless run short; the next cron run continues from the cursor.
    const result = await runIndexer({ maxBlocks: 50_000 });
    return NextResponse.json(result, { status: result.ok ? 200 : 503 });
  } catch (e) {
    return NextResponse.json({ ok: false, message: (e as Error).message }, { status: 500 });
  }
}
