# Elysium Index ($ELX)

**One token. One ecosystem.** Website and rewards dashboard for $ELX, an ecosystem rewards token on Volta (Elysium chain). Holders receive a basket of five Elysium tokens (VOLTA, MONTRA, LIQUIDV, POCKET, BLOB) bought with $ELX trading fees and distributed directly to them.

Stack: Next.js 15 (App Router) · TypeScript · Tailwind CSS 4 · Framer Motion · Recharts · Viem · Supabase (optional). Deploys to Vercel.

---

## Quick start

```bash
npm install
cp .env.example .env.local     # SITE_MODE=prelaunch by default
npm run dev                    # http://localhost:3000
```

To review the full dashboard design with sample numbers, set `SITE_MODE=demo`. Demo data is generated in `src/lib/demo/data.ts`, is never used outside demo mode, and every page in demo mode carries a permanent "Demo data" banner. **Never deploy demo mode to production.**

## Site modes

| `SITE_MODE` | What visitors see |
|---|---|
| `prelaunch` (default) | Branding, explanation, five assets. All statistics are dashes, the countdown reads "Awaiting launch", Buy and wallet lookup are disabled. |
| `live` | Real data from the Elysium RPC, the indexer database and DexScreener. Missing configuration is reported, never guessed: panels show "Awaiting configuration" and `/api/status` lists the missing keys. |
| `demo` | Clearly labeled sample data for design review. |

## Live deployment

$ELX is live. The verified on-chain configuration is built in (`src/config/deployment.ts`), so a deploy with **no environment variables** serves the live dashboard. Any env var overrides its default.

| | Address |
|---|---|
| ELX token | `0x6e952c2d36c794a8883e4dc1182A23f42782538b` (deployed at block 12,259,853) |
| Market | Uniswap v4 ELX/KNTQ, pool id `0x7bd92eb5…1b58` |
| Volta fee contract | `0x3ab88ddc3cf2a012af88b60828edb4553697e5dc` (takes fees, pays them out in KNTQ) |
| $ELX fee collector | `0xb074897161e8b00d97d3f4163f73de12f7b8f4ba` (receives 70% of fee KNTQ) |
| $ELX distributor | `0xc965f84d5e3d7def2f550a1dcbc44e117f3ecec5` (buys the basket, pays holders; `excluded(address)` view) |
| Basket | VOLTA `0x0f79…68f7`, MONTRA `0x063F…F327`, LIQUIDV `0xd126…2f2D`, POCKET `0xF039…0E52`, BLOB `0x547A…aaaC` (the tokens the distributor actually buys) |

How it was verified: the mint and the first trades of the ELX contract, the Volta fee contract's KNTQ outflows on ELX trades (70/30 split), the fee collector forwarding to the distributor, and the distributor's swaps and holder payouts.

**Indexing on Vercel without a database.** With no Supabase configured, API requests index on demand (at most once a minute per server instance) into `/tmp`, rebuilding from the chain on a cold start; the Elysium RPC serves wide log ranges, so this takes seconds. Rounds from before an instance started are valued at the current price and marked "≈". Add Supabase (below) to keep distribution-time prices permanently.

**Still optional / not published on-chain:**
- `DISTRIBUTION_INTERVAL_SECONDS` (or `DISTRIBUTOR_NEXT_TIME_FUNCTION`): the distributor is run by a keeper and exposes no schedule, so the panel counts up from the last on-chain round and shows the observed cadence. Set the interval to show a countdown instead.
- `TRADING_FEE_BPS`, `MIN_ELIGIBLE_HOLDING`: shown on the site when set.
- `EXPLORER_URL` (+ `EXPLORER_API_URL`): enables transaction links.
- `RPC_URL`: the public RPC is rate limited; a keyed endpoint is recommended under real traffic.

## Architecture

```
src/
  config/            site.ts: central env-driven config (server only); public.ts: safe subset for the client; tokens.ts: basket definition
  lib/
    chain/           viem client + ERC-20 ABI
    prices/          DexScreener client
    indexer/         indexer.ts (log scanning, reorgs, retries); rounds.ts (round grouping + pricing)
    store/           Store interface; Supabase and local JSON-file implementations
    services/        Server-side services behind each API route (+ mode gating in common.ts)
    demo/            Labeled demo data (demo mode only)
    types.ts         API response types shared with the UI
  app/api/           Route handlers
  components/        brand/, layout/, sections/, ui/
supabase/schema.sql  Database schema
scripts/run-indexer.ts  CLI indexer
```

### API

All endpoints return `{ status, data, updatedAt, stale, message?, missing? }`, where `status` is `ok | demo | prelaunch | unconfigured | unavailable | error`. The UI uses it to show live, delayed, or unavailable states and the last update time. Responses are CDN-cached for a few seconds.

| Endpoint | Data |
|---|---|
| `GET /api/stats` | Total/24h distributed (USD), holders rewarded, completed rounds, last distribution |
| `GET /api/rewards/pot` | Current pot balance (native units + USD) and estimated value per basket asset |
| `GET /api/rewards/next` | Next distribution status, time (when known), round number, source |
| `GET /api/rewards/history?page=&pageSize=` | Paginated rounds |
| `GET /api/rewards/history?round=N` | One round: spend, purchased, distributed and undistributed per asset, plus tx links |
| `GET /api/rewards/basket?range=24h\|7d\|30d\|all` | Per-asset price, target vs actual share, amounts and USD |
| `GET /api/rewards/chart` | Daily USD distributed (the client computes cumulative) |
| `GET /api/rewards/wallet/[address]` | Balance, eligibility, share, lifetime/24h rewards, next estimate, per-asset totals, history |
| `GET /api/market` | $ELX price, market cap, volume, 24h change, liquidity (prefers ELX/KNTQ), holders |
| `GET /api/status` | Mode, missing config, indexer freshness (no secrets) |
| `GET /api/cron/index` | Runs one incremental indexing pass (requires `Authorization: Bearer $CRON_SECRET`) |

### How rewards are indexed

The model does not depend on the distributor's internal code:

- **Payout**: an ERC-20 `Transfer` of a basket token **from** a configured distributor address to another address. Only these count as rewards, so unrelated tokens a wallet receives are never counted.
- **Purchase**: a basket token `Transfer` **to** a distributor from anyone else, typically a DEX pool during a swap. Purchases are stored separately and are never counted as distributions. The pot asset spent is read from the same transaction.
- **Round**: payout transactions within `ROUND_GAP_SECONDS` of each other. A round is finalized once the chain is past that gap. Until then the dashboard shows "In progress". Purchases since the previous round are attached to it.
- **USD values**: each indexer run snapshots DexScreener prices. A round is valued at the nearest snapshot within `PRICE_TOLERANCE_SECONDS`. Rounds without a nearby snapshot (e.g. history backfilled before the indexer ran) are shown as **Unpriced** and left out of USD totals rather than valued at today's price. The wallet view shows "received" (distribution-time) and "now" (current price) values separately.
- **Integrity**: amounts are stored as integer strings and formatted with each token's decimals. Rows are unique by `(tx hash, log index)`. Only blocks with `INDEXER_CONFIRMATIONS` confirmations are indexed. Each run checks the stored cursor's block hash, and on a mismatch rolls back `INDEXER_REORG_DEPTH` blocks. `getLogs` ranges halve automatically when the RPC rejects them. Rate-limit errors back off exponentially.
- **Resuming**: the cursor (last block + hash) persists, so each run continues where the last one stopped.

If the distributor contract emits its own events (e.g. `Distributed(round, …)`), extend `indexer.ts` to read them for exact round numbers. The `Store` interface stays the same.

### Countdown

The countdown is never a free-running timer. In priority order:

1. `DISTRIBUTOR_NEXT_TIME_FUNCTION`, read from the distributor contract.
2. `DISTRIBUTION_INTERVAL_SECONDS` added to the **last indexed on-chain round**.
3. Otherwise a status only: "Awaiting first round" or "Schedule pending".

When the time passes without a new round, it shows "Due, awaiting on-chain execution". While payouts are landing, it shows "In progress".

## Indexing

**Local / VPS / GitHub Action**

```bash
npm run index             # one pass (backfills until caught up)
```

```bash
npm run index -- --watch  # keep running every INDEXER_POLL_SECONDS
```

Without Supabase credentials, data is stored in `.data/index.json`.

**Supabase (required on Vercel)**

1. Create a project and run `supabase/schema.sql` in the SQL editor.
2. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (server-side only; Row Level Security keeps tables closed to anonymous clients).
3. Run `npm run index` once locally against the same database to backfill from `ELX_DEPLOYMENT_BLOCK`. A serverless run is capped at 50k blocks.

## Deploying to Vercel

1. Import the repository. The framework preset is Next.js and no build settings are needed.
2. Add the environment variables from `.env.example` (Production and Preview).
3. Set `CRON_SECRET`. `vercel.json` schedules `/api/cron/index` every 5 minutes. Vercel Hobby only allows daily crons, so on Hobby either upgrade or call the endpoint from an external scheduler (e.g. a GitHub Actions `schedule` running `curl -H "Authorization: Bearer $CRON_SECRET" https://<site>/api/cron/index`), or run `npm run index -- --watch` on a small server.
4. Set `SITE_URL` to the production domain (used for metadata, the sitemap and Open Graph images).

## Brand

- The emblem lives in `src/components/brand/mark-paths.ts` (and `public/brand/elysium-index-mark.svg`). No source SVG was supplied, so it is a vector reconstruction traced from the approved mockup: five rounded pentagram elements around a pentagonal void. **If the official master SVG exists, replace these paths with it.** Every usage on the site (nav, hero, favicon, Open Graph image) reads from that one file.
- The hero emblem is a real-time 3D glass render (three.js, `src/components/brand/emblem-scene.ts`) extruded from the same paths. It loads after first paint, pauses when off-screen, holds still under reduced motion, and falls back to the SVG glass emblem without WebGL.
- Basket tokens use a minimalist single-color icon set (`src/components/brand/TokenIcon.tsx`), redrawn on a 24px grid from each project's official logo as supplied by the team. Icons inherit `currentColor`.
- Colors are defined as Tailwind theme tokens in `src/app/globals.css`. Typeface: Geist.
- Token logos are not used. The five assets appear in type only until official logos are verified.
- The Open Graph and Twitter images are generated (`src/app/opengraph-image.tsx`). To use the X banner instead, put it at `src/app/opengraph-image.png` and delete the `.tsx`.

## Scripts

| Script | |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run typecheck` | TypeScript check |
| `npm run index` | Indexer CLI |
