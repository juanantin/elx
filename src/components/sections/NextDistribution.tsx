"use client";
import { useEffect, useState } from "react";
import { useApi } from "@/hooks/useApi";
import { amount, bps, DASH, usd } from "@/lib/format";
import type { NextData, PotData, PublicConfig } from "@/lib/types";
import { TokenBadge } from "@/components/brand/TokenIcon";
import { Card, Freshness, Skeleton } from "@/components/ui/primitives";

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** No published schedule: count up from the last on-chain round instead of guessing a time. */
const isElapsed = (n: NextData | null) => !!n && n.status === "unknown" && n.lastAt != null;

function Digits({ secs, label }: { secs: number; label: string }) {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  const parts = h > 0 ? [[pad(h), "HRS"], [pad(m), "MIN"], [pad(s), "SEC"]] : [[pad(m), "MIN"], [pad(s), "SEC"]];
  return (
    <div className="flex items-start gap-2" role="timer" aria-live="off" aria-label={`${h} hours ${m} minutes ${s} seconds ${label}`}>
      {parts.map(([v, l], i) => (
        <div key={l} className="flex items-start gap-2">
          {i > 0 && <span className="pt-1 text-[46px] font-semibold leading-none text-fg/45 sm:text-[60px]">:</span>}
          <div className="flex flex-col items-center">
            <span className="num text-[56px] font-bold leading-none tracking-[-0.035em] text-fg [text-shadow:0_0_30px_rgba(160,240,255,0.18)] sm:text-[72px]">{v}</span>
            <span className="eyebrow mt-2 !text-[10px]">{l}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function Countdown({ next, fallback }: { next: NextData | null; fallback: string }) {
  const now = useNow(next?.status === "scheduled" || isElapsed(next));
  if (isElapsed(next)) return <Digits secs={Math.max(0, Math.floor((now - next!.lastAt!) / 1000))} label="since the last distribution" />;
  if (!next || next.status !== "scheduled" || next.nextAt == null) {
    const label: Record<string, string> = {
      due: "Executing soon",
      in_progress: "Distributing",
      awaiting_first: "Awaiting first round",
      unknown: "Schedule pending",
    };
    return (
      <div className="flex h-[76px] items-center sm:h-[88px]">
        <span className="text-[28px] font-semibold tracking-[-0.02em] text-fg/90 sm:text-[30px]">{next ? label[next.status] ?? DASH : fallback}</span>
      </div>
    );
  }
  return <Digits secs={Math.max(0, Math.floor((next.nextAt - now) / 1000))} label="until the next distribution" />;
}

function Progress({ next }: { next: NextData | null }) {
  const now = useNow(next?.status === "scheduled" || isElapsed(next));
  let p: number | null = null;
  // Elapsed mode: progress through the typical observed cycle (informational).
  if (isElapsed(next) && next!.typicalIntervalSeconds) p = Math.min(1, (now - next!.lastAt!) / (next!.typicalIntervalSeconds * 1000));
  if (next?.status === "scheduled" && next.nextAt && next.lastAt) p = Math.min(1, Math.max(0, (now - next.lastAt) / (next.nextAt - next.lastAt)));
  if (next?.status === "due" || next?.status === "in_progress") p = 1;
  return (
    <div className="h-[3px] w-full overflow-hidden rounded-full bg-line/70" role="progressbar" aria-label="Current distribution cycle" aria-valuemin={0} aria-valuemax={100} aria-valuenow={p != null ? Math.round(p * 100) : undefined}>
      <div className="h-full rounded-full bg-gradient-to-r from-accent/40 to-accent shadow-[0_0_12px_rgba(0,217,237,0.6)] transition-[width] duration-1000 ease-linear" style={{ width: `${(p ?? 0) * 100}%` }} />
    </div>
  );
}

const STATUS_TEXT: Record<string, string> = {
  scheduled: "Scheduled",
  due: "Due · awaiting on-chain execution",
  in_progress: "In progress · payouts being sent",
  awaiting_first: "Awaiting first distribution",
  unknown: "Waiting for the next on-chain round",
};

export function NextDistribution({ cfg }: { cfg: PublicConfig }) {
  const next = useApi<NextData>("/api/rewards/next", 20_000);
  const pot = useApi<PotData>("/api/rewards/pot", 20_000);
  const n = next.data;
  const p = pot.data;
  const loading = next.loading || pot.loading;

  return (
    <Card lit className="overflow-hidden">
      <div className="grid grid-cols-1 divide-y divide-line/70 lg:grid-cols-[1fr_1fr_1.55fr] lg:divide-x lg:divide-y-0">
        {/* Countdown */}
        <div className="px-6 py-6 sm:px-8 sm:py-7">
          <p className="eyebrow mb-4 !text-fg/85">{isElapsed(n) ? "Since last distribution" : "Next distribution"}</p>
          {loading && !n ? <Skeleton className="h-[64px] w-[200px]" /> : <Countdown next={n} fallback={next.env?.status === "prelaunch" ? "Awaiting launch" : next.env?.status === "unconfigured" ? "Awaiting setup" : DASH} />}
          <p className="mt-3 text-[12px] text-muted">
            {n?.source === "contract"
              ? "Synced with the distributor contract"
              : n?.source === "schedule"
                ? "Per schedule, anchored on the last on-chain round"
                : isElapsed(n)
                  ? n!.typicalIntervalSeconds
                    ? `Rounds have run about every ${n!.typicalIntervalSeconds >= 120 ? `${Math.round(n!.typicalIntervalSeconds / 60)} min` : `${n!.typicalIntervalSeconds}s`} on-chain`
                    : "Live from the distributor contract"
                  : next.env?.status === "prelaunch"
                    ? "Starts after launch"
                    : "\u00a0"}
          </p>
        </div>

        {/* Pot */}
        <div className="px-6 py-6 sm:px-8 sm:py-7">
          <p className="eyebrow mb-4">Reward pot (est.)</p>
          {loading && !p ? (
            <Skeleton className="h-[56px] w-[220px]" />
          ) : (
            <p className="num text-gradient text-[52px] font-bold leading-none tracking-[-0.035em] sm:text-[68px]">{usd(p?.usd)}</p>
          )}
          <p className="num mt-3 text-[13px] text-muted">
            {p?.amount != null ? `${amount(p.amount, 4)} ${p.symbol}` : DASH}
            {p?.priceUsd != null && <span className="text-muted/70"> · {p.symbol} {usd(p.priceUsd, { cents: true })}</span>}
          </p>
        </div>

        {/* Basket */}
        <div className="px-6 py-6 sm:px-8 sm:py-7">
          <p className="eyebrow mb-4 text-center lg:text-left">Next distribution basket</p>
          <ul className="grid grid-cols-5 gap-1 sm:gap-3">
            {cfg.basket.map((t) => {
              const est = p?.allocations.find((a) => a.symbol === t.symbol)?.estimatedUsd;
              return (
                <li key={t.symbol} className="flex flex-col items-center gap-2 text-center">
                  <TokenBadge symbol={t.symbol} />
                  <span className="text-[11px] font-semibold tracking-[0.04em] text-fg sm:text-[13px]">{t.symbol}</span>
                  <span className="num text-[11px] text-muted sm:text-[12px]">{bps(t.allocationBps)}</span>
                  <span className="num text-[11px] text-fg/80 sm:text-[13px]">{est != null ? usd(est) : DASH}</span>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-center text-[11px] text-muted lg:text-left">Estimated value per asset from the current pot and configured allocation. Final amounts depend on execution.</p>
        </div>
      </div>

      <div className="border-t border-line/70 px-6 py-4 sm:px-8">
        <Progress next={n} />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-[12px] text-muted">
          <span className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span>
              Round <span className="num text-fg">{n?.round != null ? `#${n.round}` : DASH}</span>
            </span>
            <span>
              Status <span className="text-fg">{n ? STATUS_TEXT[n.status] : next.env?.status === "prelaunch" ? "Awaiting launch" : DASH}</span>
            </span>
            {cfg.intervalSeconds ? (
              <span>
                Interval <span className="text-fg">{cfg.intervalSeconds >= 3600 ? `${cfg.intervalSeconds / 3600}h` : `${Math.round(cfg.intervalSeconds / 60)} min`}</span>
              </span>
            ) : null}
          </span>
          <Freshness env={next.env} failed={next.failed} fetchedAt={next.fetchedAt} />
        </div>
      </div>
    </Card>
  );
}
