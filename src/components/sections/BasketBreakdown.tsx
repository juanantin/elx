"use client";
import { useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { TokenIcon } from "@/components/brand/TokenIcon";
import { useApi } from "@/hooks/useApi";
import { bps, compactAmount, pct, price, usd } from "@/lib/format";
import type { BasketData, PublicConfig, RangeKey } from "@/lib/types";
import { Card, Freshness, Segmented, Skeleton, TOKEN_COLORS } from "@/components/ui/primitives";

const RANGES: { value: RangeKey; label: string }[] = [
  { value: "24h", label: "24H" },
  { value: "7d", label: "7D" },
  { value: "30d", label: "30D" },
  { value: "all", label: "ALL" },
];

export function BasketBreakdown({ cfg }: { cfg: PublicConfig }) {
  const [range, setRange] = useState<RangeKey>("all");
  const { data, env, loading, failed, fetchedAt } = useApi<BasketData>(`/api/rewards/basket?range=${range}`, 60_000);
  const rows = data?.rows ?? null;
  const total = rows?.reduce((s, r) => s + (r.distributedUsd ?? 0), 0) ?? 0;
  const hasActual = total > 0;
  const equalSplit = cfg.basket.every((t) => t.allocationBps === cfg.basket[0].allocationBps);

  // Donut shows actual distribution when available, otherwise the configured target.
  const slices = hasActual
    ? rows!.map((r) => ({ symbol: r.symbol, value: r.distributedUsd ?? 0 }))
    : cfg.basket.map((t) => ({ symbol: t.symbol, value: t.allocationBps }));

  return (
    <Card className="p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-[20px] font-semibold tracking-[-0.01em]">Rewards breakdown</h3>
          <p className="mt-1 text-[13px] text-muted">Distribution across the five ecosystem assets.</p>
        </div>
        <Segmented label="Time range" options={RANGES} value={range} onChange={setRange} />
      </div>

      <div className="mt-6 grid grid-cols-1 items-center gap-8 lg:grid-cols-[260px_1fr]">
        <div className="relative mx-auto h-[220px] w-[220px] sm:h-[240px] sm:w-[240px]">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={slices} dataKey="value" nameKey="symbol" innerRadius="70%" outerRadius="96%" paddingAngle={1.6} stroke="none" startAngle={90} endAngle={-270} isAnimationActive>
                {slices.map((s) => (
                  <Cell key={s.symbol} fill={TOKEN_COLORS[s.symbol]} fillOpacity={hasActual ? 0.95 : 0.35} />
                ))}
              </Pie>
              {hasActual && (
                <Tooltip
                  cursor={false}
                  content={({ active, payload }) =>
                    active && payload?.[0] ? (
                      <div className="rounded-lg border border-line bg-bg/95 px-3 py-2 text-[12px] shadow-xl">
                        <span className="font-semibold">{payload[0].name}</span> <span className="num text-muted">{usd(payload[0].value as number)}</span>
                      </div>
                    ) : null
                  }
                />
              )}
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="eyebrow !text-[10px]">{hasActual ? "Distributed" : "Target split"}</span>
            {loading && !rows ? <Skeleton className="mt-2 h-6 w-20" /> : <span className="num mt-1 text-[22px] font-semibold">{hasActual ? usd(total, { compact: true }) : equalSplit ? `5 × ${bps(cfg.basket[0].allocationBps)}` : "Custom"}</span>}
            <span className="mt-1 text-[11px] text-muted">{hasActual ? RANGES.find((r) => r.value === range)?.label : "configured"}</span>
          </div>
        </div>

        {/* Desktop table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="data-table w-full text-[13px]">
            <thead>
              <tr>
                <th>Asset</th>
                <th className="!text-right">Price</th>
                <th className="!text-right" title="Configured basket allocation">Target</th>
                <th className="!text-right" title="Actual share of USD distributed in the selected range">Actual</th>
                <th className="!text-right">Distributed</th>
                <th className="!text-right">USD</th>
                <th className="!text-right">24h</th>
                <th className="!text-right">Lifetime</th>
              </tr>
            </thead>
            <tbody>
              {cfg.basket.map((t) => {
                const r = rows?.find((x) => x.symbol === t.symbol);
                const sk = loading && !rows;
                const cell = (v: string) => (sk ? <Skeleton className="h-4 w-14" /> : v);
                return (
                  <tr key={t.symbol}>
                    <td>
                      <span className="flex items-center gap-2.5 font-semibold">
                        <TokenIcon symbol={t.symbol} className="h-[18px] w-[18px]" style={{ color: TOKEN_COLORS[t.symbol] }} />
                        {t.symbol}
                      </span>
                    </td>
                    <td className="num text-right text-fg/85">{cell(price(r?.priceUsd))}</td>
                    <td className="num text-right text-muted">{bps(t.allocationBps)}</td>
                    <td className="num text-right text-fg/85">{cell(pct(r?.actualShare))}</td>
                    <td className="num text-right text-fg/85">{cell(compactAmount(r?.distributedAmount))}</td>
                    <td className="num text-right font-medium">{cell(usd(r?.distributedUsd))}</td>
                    <td className="num text-right text-fg/85">{cell(usd(r?.usd24h))}</td>
                    <td className="num text-right text-fg/85">{cell(usd(r?.lifetimeUsd))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile list */}
        <ul className="divide-y divide-line-soft md:hidden">
          {cfg.basket.map((t) => {
            const r = rows?.find((x) => x.symbol === t.symbol);
            return (
              <li key={t.symbol} className="py-3">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2.5 text-[14px] font-semibold">
                    <TokenIcon symbol={t.symbol} className="h-[18px] w-[18px]" style={{ color: TOKEN_COLORS[t.symbol] }} />
                    {t.symbol}
                  </span>
                  <span className="num text-[14px] font-medium">{usd(r?.distributedUsd)}</span>
                </div>
                <div className="num mt-1.5 grid grid-cols-3 gap-2 text-[11px] text-muted">
                  <span>Target {bps(t.allocationBps)}</span>
                  <span>Actual {pct(r?.actualShare)}</span>
                  <span className="text-right">{price(r?.priceUsd)}</span>
                  <span className="col-span-2">{compactAmount(r?.distributedAmount)} {t.symbol}</span>
                  <span className="text-right">24h {usd(r?.usd24h)}</span>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line/70 pt-4 text-[11px] text-muted">
        <p>
          <span className="text-fg/80">Target</span> is the configured basket allocation. <span className="text-fg/80">Actual</span> is the measured share of USD distributed in the selected range, valued at distribution-time prices.
          {!hasActual && rows ? " No distributions in this range yet." : ""}
          {env?.status === "prelaunch" ? " Live figures appear after launch." : ""}
        </p>
        <Freshness env={env} failed={failed} fetchedAt={fetchedAt} />
      </div>
    </Card>
  );
}
