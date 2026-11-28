"use client";
import { useApi } from "@/hooks/useApi";
import { DASH, int, price, shortAddr, usd } from "@/lib/format";
import type { MarketData, PublicConfig } from "@/lib/types";
import { ArrowUpRight, Card, CopyButton, Freshness, Skeleton } from "@/components/ui/primitives";

export function Market({ cfg }: { cfg: PublicConfig }) {
  const { data: m, env, loading, failed, fetchedAt } = useApi<MarketData>("/api/market", 45_000);
  const sk = loading && !m;
  const change = m?.priceChange24h;
  const items: { label: string; value: React.ReactNode }[] = [
    { label: "Price", value: price(m?.priceUsd) },
    {
      label: "24h change",
      value: change == null ? DASH : <span className={change >= 0 ? "text-accent" : "text-danger"}>{`${change >= 0 ? "+" : ""}${change.toFixed(2)}%`}</span>,
    },
    { label: "Market cap", value: usd(m?.marketCapUsd, { compact: true }) },
    { label: "24h volume", value: usd(m?.volume24hUsd, { compact: true }) },
    { label: "Liquidity", value: usd(m?.liquidityUsd, { compact: true }) },
    { label: "Holders", value: int(m?.holders) },
  ];

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h3 className="text-[16px] font-semibold">$ELX market</h3>
          <span className="rounded-full border border-line px-2.5 py-0.5 text-[11px] text-muted">{m?.pairLabel ?? "ELX/KNTQ"}</span>
          {m?.pairUrl && (
            <a href={m.pairUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[12px] text-accent hover:text-fg">
              Chart <ArrowUpRight className="h-3 w-3" />
            </a>
          )}
        </div>
        <Freshness env={env} failed={failed} fetchedAt={fetchedAt} />
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-[repeat(6,minmax(0,1fr))_auto]">
        {items.map((i) => (
          <div key={i.label} className="min-w-0">
            <dt className="text-[11px] text-muted">{i.label}</dt>
            <dd className="num mt-1 truncate text-[17px] font-semibold">{sk ? <Skeleton className="h-5 w-16" /> : i.value}</dd>
          </div>
        ))}
        <div className="col-span-2 min-w-0 sm:col-span-3 lg:col-span-1">
          <dt className="text-[11px] text-muted">Contract</dt>
          <dd className="mt-1 flex items-center gap-2">
            {cfg.elxAddress ? (
              <>
                <code className="num font-mono text-[13px] text-fg/90" title={cfg.elxAddress}>
                  {shortAddr(cfg.elxAddress)}
                </code>
                <CopyButton value={cfg.elxAddress} />
              </>
            ) : (
              <span className="text-[13px] text-muted">At launch</span>
            )}
          </dd>
        </div>
      </dl>
    </Card>
  );
}
