/**
 * Run the indexer from the command line (local dev, a VPS, or a GitHub Action).
 *
 *   npm run index            # one pass
 *   npm run index -- --watch # keep running, every INDEXER_POLL_SECONDS (default 60)
 *
 * Environment is read from .env.local / .env (via Next's env loader).
 */
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd());

const watch = process.argv.includes("--watch");
const poll = Number(process.env.INDEXER_POLL_SECONDS ?? 60) * 1000;

async function main() {
  const { runIndexer } = await import("../src/lib/indexer/indexer");
  for (;;) {
    const started = Date.now();
    try {
      let result = await runIndexer();
      console.log(new Date().toISOString(), JSON.stringify(result));
      // Backfill: keep going immediately until caught up with the chain head.
      while (result.ok && result.caughtUp === false) {
        result = await runIndexer();
        console.log(new Date().toISOString(), JSON.stringify(result));
      }
      if (!result.ok && !watch) process.exitCode = 1;
    } catch (e) {
      console.error(new Date().toISOString(), "indexer error:", (e as Error).message);
      if (!watch) process.exitCode = 1;
    }
    if (!watch) break;
    await new Promise((r) => setTimeout(r, Math.max(1000, poll - (Date.now() - started))));
  }
}

main();
