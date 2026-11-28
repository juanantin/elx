"use client";
import { useApi } from "@/hooks/useApi";
import { dateTime, int, relative, usd } from "@/lib/format";
import type { StatsData } from "@/lib/types";
import { Card, Skeleton } from "@/components/ui/primitives";

const ICONS = {
  layers: (
    <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
      <path d="m12 4 8 4-8 4-8-4 8-4Z" />
      <path d="m4 12 8 4 8-4M4 16l8 4 8-4" />
    </g>
  ),
  users: (
    <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <circle cx="9" cy="9" r="3" />
      <path d="M3.5 19c.6-3 2.8-4.5 5.5-4.5s4.9 1.5 5.5 4.5" />
      <circle cx="16.5" cy="8" r="2.4" />
      <path d="M16 13.2c2.4 0 4.1 1.3 4.6 3.8" />
    </g>
  ),
  cycle: (
    <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 12a7 7 0 0 1-12.2 4.7M5 12a7 7 0 0 1 12.2-4.7" />
      <path d="M17.5 3.8v3.6h-3.6M6.5 20.2v-3.6h3.6" />
    </g>
  ),
};

function Stat({ label, value, sub, loading, icon, className = "" }: { label: string; value: string; sub: React.ReactNode; loading: boolean; icon: keyof typeof ICONS; className?: string }) {
  return (
    <Card className={`flex items-center gap-4 px-5 py-4 sm:gap-5 sm:px-6 sm:py-5 ${className}`}>
      <span className="badge hidden h-12 w-12 shrink-0 sm:grid">
        <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden>
          {ICONS[icon]}
        </svg>
      </span>
      <div className="min-w-0">
        <p className="eyebrow mb-1.5">{label}</p>
        {loading ? <Skeleton className="h-8 w-36" /> : <p className="num text-[24px] font-bold leading-tight tracking-[-0.025em] text-fg sm:text-[30px]">{value}</p>}
        <p className="mt-1 text-[12px] text-muted">{sub}</p>
      </div>
    </Card>
  );
}

export function GlobalStats() {
  const { data: s, loading, env } = useApi<StatsData>("/api/stats", 30_000);
  const l = loading && !s;
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
      <Stat
        className="col-span-2 sm:col-span-1"
        icon="layers"
        label="Total distributed"
        value={usd(s?.totalDistributedUsd)}
        loading={l}
        sub={
          <>
            <span className="num text-fg/85">{usd(s?.distributed24hUsd)}</span> in the last 24h
            {s?.estimatedRounds ? <span className="block text-muted/70">≈ includes {s.estimatedRounds} early round{s.estimatedRounds === 1 ? "" : "s"} valued at current prices</span> : null}
            {s?.unpricedRounds ? <span className="block text-muted/70">{s.unpricedRounds} round(s) without a price excluded</span> : null}
          </>
        }
      />
      <Stat
        icon="users"
        label="Holders rewarded"
        value={int(s?.holdersRewarded)}
        loading={l}
        sub={
          <>
            <span className="num text-fg/85">{int(s?.completedRounds)}</span> completed rounds
          </>
        }
      />
      <Stat
        icon="cycle"
        label="Last distribution"
        value={usd(s?.lastDistributionUsd)}
        loading={l}
        sub={s?.lastDistributionAt ? <span title={dateTime(s.lastDistributionAt)}>{relative(s.lastDistributionAt)} · {dateTime(s.lastDistributionAt)}</span> : env?.status === "prelaunch" ? "Begins after launch" : "No distributions yet"}
      />
    </div>
  );
}
