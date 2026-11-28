"use client";
import { useMemo, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useApi } from "@/hooks/useApi";
import { usd } from "@/lib/format";
import type { ChartPoint } from "@/lib/types";
import { Card, Freshness, Segmented, Skeleton } from "@/components/ui/primitives";

type Mode = "daily" | "cumulative";
type Span = "7d" | "30d" | "all";

const fmtDay = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: { value: number }[]; label?: string }) {
  if (!active || !payload?.length || !label) return null;
  return (
    <div className="rounded-lg border border-line bg-bg/95 px-3 py-2 text-[12px] shadow-xl backdrop-blur">
      <div className="text-muted">{fmtDay(label)}</div>
      <div className="num mt-0.5 text-[14px] font-semibold text-fg">{usd(payload[0].value, { cents: true })}</div>
    </div>
  );
}

export function HistoryChart() {
  const [mode, setMode] = useState<Mode>("daily");
  const [span, setSpan] = useState<Span>("30d");
  const { data, env, loading, failed, fetchedAt } = useApi<ChartPoint[]>("/api/rewards/chart", 120_000);

  const series = useMemo(() => {
    if (!data) return [];
    let acc = 0;
    const withCum = data.map((p) => ({ date: p.date, daily: p.usd, cumulative: (acc += p.usd) }));
    const n = span === "7d" ? 7 : span === "30d" ? 30 : withCum.length;
    return withCum.slice(-n).map((p) => ({ date: p.date, value: mode === "daily" ? p.daily : p.cumulative }));
  }, [data, mode, span]);

  const empty = !loading && series.length === 0;
  const axis = { stroke: "#91A8B5", fontSize: 11, tickLine: false, axisLine: false } as const;

  return (
    <Card className="p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-[20px] font-semibold tracking-[-0.01em]">Distribution history</h3>
          <p className="mt-1 text-[13px] text-muted">USD value distributed to holders, at distribution-time prices.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Segmented label="Chart mode" options={[{ value: "daily", label: "Daily" }, { value: "cumulative", label: "Cumulative" }]} value={mode} onChange={setMode} />
          <Segmented label="Chart range" options={[{ value: "7d", label: "7D" }, { value: "30d", label: "30D" }, { value: "all", label: "ALL" }]} value={span} onChange={setSpan} />
        </div>
      </div>

      <div className="relative mt-6 h-[240px] sm:h-[280px]">
        {loading && !data ? (
          <Skeleton className="h-full w-full" />
        ) : empty ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line text-center">
            <svg viewBox="0 0 300 80" className="h-16 w-56 opacity-40" aria-hidden>
              <path d="M0 70 C 60 68, 90 50, 140 46 S 230 20, 300 10" fill="none" stroke="#65C8DF" strokeWidth="1.5" strokeDasharray="4 5" />
            </svg>
            <p className="text-[13px] text-muted">{env?.status === "prelaunch" ? "History begins with the first distribution after launch." : "No distributions recorded yet."}</p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            {mode === "cumulative" || series.length > 45 ? (
              <AreaChart data={series} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="hc-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#00D9ED" stopOpacity={0.32} />
                    <stop offset="1" stopColor="#00D9ED" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="#1B3944" strokeOpacity={0.6} />
                <XAxis dataKey="date" tickFormatter={fmtDay} {...axis} minTickGap={28} />
                <YAxis {...axis} width={56} tickFormatter={(v) => usd(v, { compact: true })} />
                <Tooltip content={<ChartTooltip />} cursor={{ stroke: "#65C8DF", strokeOpacity: 0.4 }} />
                <Area type="monotone" dataKey="value" stroke="#00D9ED" strokeWidth={2} fill="url(#hc-fill)" animationDuration={700} />
              </AreaChart>
            ) : (
              <BarChart data={series} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="hc-bar" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#00D9ED" stopOpacity={0.95} />
                    <stop offset="1" stopColor="#00D9ED" stopOpacity={0.25} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="#1B3944" strokeOpacity={0.6} />
                <XAxis dataKey="date" tickFormatter={fmtDay} {...axis} minTickGap={20} />
                <YAxis {...axis} width={56} tickFormatter={(v) => usd(v, { compact: true })} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: "#00D9ED", fillOpacity: 0.06 }} />
                <Bar dataKey="value" fill="url(#hc-bar)" radius={[3, 3, 0, 0]} maxBarSize={22} animationDuration={600} />
              </BarChart>
            )}
          </ResponsiveContainer>
        )}
      </div>
      <div className="mt-4 flex justify-end">
        <Freshness env={env} failed={failed} fetchedAt={fetchedAt} />
      </div>
    </Card>
  );
}
