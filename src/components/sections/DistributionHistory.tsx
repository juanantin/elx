"use client";
import { AnimatePresence, motion } from "framer-motion";
import { Fragment, useState } from "react";
import { TokenIcon } from "@/components/brand/TokenIcon";
import { useApi } from "@/hooks/useApi";
import { amount, dateTime, DASH, int, usd } from "@/lib/format";
import type { HistoryData, RoundDetail } from "@/lib/types";
import { ArrowUpRight, Card, Freshness, Skeleton, TxLink } from "@/components/ui/primitives";

const STATUS_STYLE: Record<string, string> = {
  completed: "text-accent",
  partial: "text-warn",
  in_progress: "text-fg",
};

function RoundExpansion({ n }: { n: number }) {
  const { data: d, loading, env } = useApi<RoundDetail>(`/api/rewards/history?round=${n}`, 0);
  if (loading && !d) return <Skeleton className="my-3 h-24 w-full" />;
  if (!d) return <p className="py-3 text-[12px] text-muted">{env?.message ?? "Round details unavailable."}</p>;
  return (
    <div className="space-y-4 py-4">
      <ul className="divide-y divide-line-soft sm:hidden">
        {d.tokens.map((t) => (
          <li key={t.symbol} className="num grid grid-cols-2 gap-x-3 gap-y-1 py-2 text-[12px]">
            <span className="flex items-center gap-2 font-semibold"><TokenIcon symbol={t.symbol} className="h-4 w-4 text-accent" />{t.symbol}</span>
            <span className="text-right">{usd(t.usd, { cents: true })}</span>
            <span className="text-muted">Bought {amount(t.purchasedAmount)}</span>
            <span className="text-right text-muted">Sent {amount(t.distributedAmount)}</span>
            {t.spentAmount != null && <span className="col-span-2 text-muted">Spent {amount(t.spentAmount, 4)} {d.potSymbol}</span>}
            {t.undistributedAmount && <span className="col-span-2 text-muted">{amount(t.undistributedAmount)} carried to next round</span>}
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[460px] text-[12px]">
          <thead>
            <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-muted">
              <th className="pb-2 font-medium">Asset</th>
              <th className="pb-2 text-right font-medium">Spent</th>
              <th className="pb-2 text-right font-medium">Purchased</th>
              <th className="pb-2 text-right font-medium">Distributed</th>
              <th className="pb-2 text-right font-medium">Recipients</th>
              <th className="pb-2 text-right font-medium">Value</th>
            </tr>
          </thead>
          <tbody>
            {d.tokens.map((t) => (
              <tr key={t.symbol} className="border-t border-line-soft">
                <td className="py-2 font-semibold"><span className="flex items-center gap-2"><TokenIcon symbol={t.symbol} className="h-4 w-4 text-accent" />{t.symbol}</span></td>
                <td className="num py-2 text-right text-fg/85">{t.spentAmount != null ? `${amount(t.spentAmount, 4)} ${d.potSymbol}` : DASH}</td>
                <td className="num py-2 text-right text-fg/85">{amount(t.purchasedAmount)}</td>
                <td className="num py-2 text-right">
                  {amount(t.distributedAmount)}
                  {t.undistributedAmount && <span className="block text-[10px] text-muted">{amount(t.undistributedAmount)} carried to next round</span>}
                </td>
                <td className="num py-2 text-right text-fg/85">{int(t.recipients)}</td>
                <td className="num py-2 text-right">{usd(t.usd, { cents: true })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-2">
        {d.txs.map((t) => (
          <a
            key={t.hash + t.kind}
            href={t.url ?? undefined}
            target="_blank"
            rel="noopener noreferrer"
            aria-disabled={!t.url}
            className={`num inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 font-mono text-[11px] ${t.url ? "text-fg/85 hover:border-accent/60 hover:text-fg" : "pointer-events-none text-muted"}`}
          >
            <span className="font-sans text-muted">{t.kind === "purchase" ? "Buy" : "Payout"}</span>
            {t.hash.slice(0, 8)}…{t.hash.slice(-4)}
            {t.url && <ArrowUpRight className="h-3 w-3" />}
          </a>
        ))}
      </div>
    </div>
  );
}

export function DistributionHistory() {
  const [page, setPage] = useState(1);
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const pageSize = all ? 12 : 5;
  const { data, env, loading, failed, fetchedAt } = useApi<HistoryData>(`/api/rewards/history?page=${page}&pageSize=${pageSize}`, 30_000);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const rows = data?.rounds ?? [];

  return (
    <Card as="section" className="flex h-full flex-col p-5 sm:p-7" aria-labelledby="history-title">
      <div className="flex items-center justify-between gap-4">
        <h2 id="history-title" className="text-[22px] font-semibold tracking-[-0.01em] sm:text-[24px]">
          Distribution History
        </h2>
        {data && data.total > 5 && (
          <button
            type="button"
            onClick={() => {
              setAll((a) => !a);
              setPage(1);
              setOpen(null);
            }}
            className="inline-flex items-center gap-1 text-[13px] text-accent hover:text-fg"
          >
            {all ? "Show recent" : "View all"} <ArrowUpRight />
          </button>
        )}
      </div>

      <div className="mt-5 flex-1">
        <table className="data-table w-full text-[13px]">
          <thead>
            <tr>
              <th>Round</th>
              <th>Date</th>
              <th className="hidden sm:table-cell">Holders</th>
              <th className="!text-right">Amount</th>
              <th className="hidden !text-right sm:table-cell">Status</th>
              <th className="w-8 !text-right">Tx</th>
            </tr>
          </thead>
          <tbody>
            {loading && !data
              ? Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={6}>
                      <Skeleton className="h-5 w-full" />
                    </td>
                  </tr>
                ))
              : rows.map((r) => {
                  const isOpen = open === r.number;
                  return (
                    <Fragment key={r.number}>
                      <tr className="group">
                        <td>
                          <button
                            type="button"
                            onClick={() => setOpen(isOpen ? null : r.number)}
                            aria-expanded={isOpen}
                            aria-label={`Round ${r.number} details`}
                            className="num inline-flex items-center gap-1.5 font-semibold text-fg hover:text-accent"
                          >
                            <svg viewBox="0 0 12 12" className={`h-2.5 w-2.5 text-muted transition-transform ${isOpen ? "rotate-90" : ""}`} aria-hidden>
                              <path d="M4 2.5 7.5 6 4 9.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                            </svg>
                            #{r.number}
                          </button>
                        </td>
                        <td className="num text-fg/85">{dateTime(r.endedAt)}</td>
                        <td className="num hidden text-fg/85 sm:table-cell">{int(r.recipients)}</td>
                        <td className="num text-right font-semibold">{r.totalUsd != null ? <span title={r.estimated ? "Valued at a later price: no price snapshot near this round" : undefined}>{r.estimated ? "≈ " : ""}{usd(r.totalUsd)}</span> : <span className="font-normal text-muted" title="No distribution-time price available">Unpriced</span>}</td>
                        <td className={`hidden text-right text-[12px] capitalize sm:table-cell ${STATUS_STYLE[r.status] ?? ""}`}>{r.status.replace("_", " ")}</td>
                        <td className="text-right">
                          <TxLink url={r.txUrl} hash={r.txHash} />
                        </td>
                      </tr>
                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <tr>
                            <td colSpan={6} className="!border-t-0 !p-0">
                              {/* w-0 + min-w-full keeps wide detail content from stretching the table */}
                              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="w-0 min-w-full overflow-hidden">
                                <RoundExpansion n={r.number} />
                              </motion.div>
                            </td>
                          </tr>
                        )}
                      </AnimatePresence>
                    </Fragment>
                  );
                })}
          </tbody>
        </table>
        {!loading && rows.length === 0 && (
          <p className="border-t border-line-soft py-10 text-center text-[13px] text-muted">
            {env?.status === "prelaunch" ? "Completed rounds will appear here after launch." : env?.status === "unconfigured" ? "Awaiting live data configuration." : "No completed rounds yet."}
          </p>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[12px] text-muted">
        {all && pages > 1 ? (
          <div className="flex items-center gap-2">
            <button type="button" className="rounded-full border border-line px-3 py-1 hover:text-fg disabled:opacity-40" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Prev
            </button>
            <span className="num">
              {page} / {pages}
            </span>
            <button type="button" className="rounded-full border border-line px-3 py-1 hover:text-fg disabled:opacity-40" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
              Next
            </button>
          </div>
        ) : (
          <span>Every round is verifiable on the Elysium explorer.</span>
        )}
        <Freshness env={env} failed={failed} fetchedAt={fetchedAt} />
      </div>
    </Card>
  );
}
