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

## Going live: what must be supplied

None of these values could be verified while building, so none are hardcoded. Set them in the environment (see `.env.example` for details on each):

| Key | What |
|---|---|
| `ELX_ADDRESS`, `ELX_DEPLOYMENT_BLOCK` | Deployed $ELX contract and its deployment block |
| `ELX_TRADE_URL` | Official Volta trading page (enables the Buy buttons) |
| `DISTRIBUTOR_ADDRESSES` | Address(es) that send reward tokens to holders |
| `FEE_COLLECTOR_ADDRESS`, `POT_ASSET_*` | Where fees accumulate, and in which asset (pot panel) |
| `TOKEN_<SYMBOL>_ADDRESS` ×5 | The five official basket token contracts |
| `DISTRIBUTION_INTERVAL_SECONDS` or `DISTRIBUTOR_NEXT_TIME_FUNCTION` | Countdown source |
| `TRADING_FEE_BPS`, `MIN_ELIGIBLE_HOLDING`, `EXCLUDED_WALLETS` | Mechanics shown on the site and used for eligibility |
| `EXPLORER_URL` (+ optional `EXPLORER_API_URL`) | Transaction links and holder count |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET` | Production indexing |

Then set `SITE_MODE=live` and redeploy. No code changes are needed.

**Verified while building:** `https://rpc.elysium.kinetiq.xyz` serves chain ID `99901` (the old `rpc.volta.family` is closed). It is rate limited, so use a keyed RPC endpoint for indexing (the RPC error message points to Conduit). DexScreener lists Elysium as chain `elysium`.

**Candidate basket addresses (unconfirmed):** DexScreener shows several tokens with each symbol on Elysium, including copies. The most liquid ones at build time were VOLTA `0x0f79…68f7` (another VOLTA `0x4674…095b` also has deep liquidity), MONTRA `0x063F…F327`, LIQUIDV `0xd126…2f2D`, POCKET "Pocket Perps" `0xF039…0E52`, and BLOB `0x547A…aaaC` or `0x69E5…B10B`. The team must confirm the official contracts before they go into config. Two "Elysium Index / ELX" tokens already trade on DexScreener (`0xCA5A…AE9E`, `0xAf17…06BC`); treat them as unverified until the team confirms the real deployment.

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
