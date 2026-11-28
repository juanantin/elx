"use client";
import { useApi } from "@/hooks/useApi";
import { dateTime, int, relative, usd } from "@/lib/format";
import type { StatsData } from "@/lib/types";
import { Card, Skeleton } from "@/components/ui/primitives";

function Stat({ label, value, sub, loading, className = "" }: { label: string; value: string; sub: React.ReactNode; loading: boolean; className?: string }) {
  return (
    <Card className={`px-5 py-4 sm:px-6 sm:py-5 ${className}`}>
      <p className="eyebrow mb-2">{label}</p>
      {loading ? <Skeleton className="h-8 w-36" /> : <p className="num text-[24px] font-semibold sm:text-[28px] leading-tight tracking-[-0.02em] text-fg">{value}</p>}
      <p className="mt-1.5 text-[12px] text-muted">{sub}</p>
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
        label="Total distributed"
        value={usd(s?.totalDistributedUsd)}
        loading={l}
        sub={
          <>
            <span className="num text-fg/85">{usd(s?.distributed24hUsd)}</span> in the last 24h
            {s?.unpricedRounds ? <span className="block text-muted/70">{s.unpricedRounds} round(s) without a distribution-time price excluded</span> : null}
          </>
        }
      />
      <Stat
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
        label="Last distribution"
        value={usd(s?.lastDistributionUsd)}
        loading={l}
        sub={s?.lastDistributionAt ? <span title={dateTime(s.lastDistributionAt)}>{relative(s.lastDistributionAt)} · {dateTime(s.lastDistributionAt)}</span> : env?.status === "prelaunch" ? "Begins after launch" : "No distributions yet"}
      />
    </div>
  );
}
