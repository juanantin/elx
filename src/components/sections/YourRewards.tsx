"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { isAddress } from "viem";
import { useApi } from "@/hooks/useApi";
import { amount, dateTime, DASH, int, pct, usd } from "@/lib/format";
import type { PublicConfig, WalletData } from "@/lib/types";
import { TokenIcon } from "@/components/brand/TokenIcon";
import { Card, Freshness, Skeleton, TOKEN_COLORS, TxLink } from "@/components/ui/primitives";

declare global {
  interface Window {
    ethereum?: { request: (a: { method: string }) => Promise<unknown> };
  }
}

const STORAGE_KEY = "elx:last-wallet";

function Metric({ label, value, hint, loading }: { label: string; value: React.ReactNode; hint?: string; loading?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] text-muted">{label}</p>
      {loading ? <Skeleton className="mt-1 h-5 w-20" /> : <p className="num mt-0.5 truncate text-[16px] font-semibold text-fg">{value}</p>}
      {hint && <p className="mt-0.5 text-[10px] text-muted/80">{hint}</p>}
    </div>
  );
}

export function YourRewards({ cfg }: { cfg: PublicConfig }) {
  const [input, setInput] = useState("");
  const [address, setAddress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [hasWallet, setHasWallet] = useState(false);
  const { data: w, env, loading, failed, fetchedAt } = useApi<WalletData>(address ? `/api/rewards/wallet/${address}` : null, 60_000);
  const disabled = cfg.mode === "prelaunch";

  useEffect(() => {
    setHasWallet(typeof window !== "undefined" && !!window.ethereum);
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && isAddress(saved)) setInput(saved);
    } catch {
      /* storage unavailable */
    }
  }, []);

  const submit = (value: string) => {
    const v = value.trim();
    if (!isAddress(v)) {
      setError("Enter a valid wallet address (0x…40 hex characters).");
      return;
    }
    setError(null);
    setAddress(v);
    try {
      localStorage.setItem(STORAGE_KEY, v);
    } catch {
      /* ignore */
    }
  };

  const connect = async () => {
    try {
      const accounts = (await window.ethereum!.request({ method: "eth_requestAccounts" })) as string[];
      if (accounts?.[0]) {
        setInput(accounts[0]);
        submit(accounts[0]);
      }
    } catch {
      setError("Wallet connection was cancelled.");
    }
  };

  const slices = useMemo(() => {
    const t = w?.tokens.filter((x) => (x.usdAtDistribution ?? 0) > 0) ?? [];
    return t.length ? t.map((x) => ({ symbol: x.symbol, value: x.usdAtDistribution! })) : cfg.basket.map((b) => ({ symbol: b.symbol, value: 1 }));
  }, [w, cfg.basket]);
  const hasRewards = !!w?.tokens.some((x) => (x.usdAtDistribution ?? 0) > 0);
  const busy = loading && !!address && !w;

  return (
    <Card as="section" className="flex h-full flex-col p-5 sm:p-7" aria-labelledby="rewards-title">
      <h2 id="rewards-title" className="text-[22px] font-semibold tracking-[-0.01em] sm:text-[24px]">
        Your Rewards
      </h2>
      <p className="mt-1 text-[13px] text-muted">Check earnings from ecosystem distributions. No wallet connection or signature required.</p>

      <form
        className="mt-5 flex flex-col gap-2.5 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          submit(input);
        }}
      >
        <label htmlFor="wallet" className="sr-only">
          Wallet address
        </label>
        <div className="relative flex-1">
          <svg viewBox="0 0 20 20" className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
            <rect x="2.5" y="4.5" width="15" height="11" rx="2.5" />
            <path d="M13 10h2.5" strokeLinecap="round" />
          </svg>
          <input
            id="wallet"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Enter your wallet address (0x…)"
            spellCheck={false}
            autoComplete="off"
            inputMode="text"
            disabled={disabled}
            aria-invalid={!!error}
            aria-describedby={error ? "wallet-error" : undefined}
            className="num h-12 w-full rounded-full border border-line bg-bg/60 pl-11 pr-4 font-mono text-[13px] text-fg placeholder:font-sans placeholder:text-muted/80 transition-colors focus:border-accent/70 focus:outline-none disabled:opacity-50"
          />
        </div>
        <button type="submit" className="btn btn-primary h-12 px-8" disabled={disabled}>
          Check
        </button>
      </form>
      <div className="mt-2 flex min-h-5 flex-wrap items-center justify-between gap-2 text-[12px]">
        {error ? (
          <p id="wallet-error" className="text-danger" role="alert">
            {error}
          </p>
        ) : disabled ? (
          <p className="text-muted">Wallet lookup opens at launch.</p>
        ) : (
          <span />
        )}
        {hasWallet && !disabled && (
          <button type="button" onClick={connect} className="text-muted underline-offset-4 hover:text-fg hover:underline">
            Use connected wallet
          </button>
        )}
      </div>

      {/* Summary */}
      <AnimatePresence initial={false}>
        {address && (
          <motion.div key="summary" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            {env && env.status !== "ok" && env.status !== "demo" && !w ? (
              <p className="mt-4 rounded-xl border border-line bg-bg/40 px-4 py-3 text-[13px] text-muted">
                {env.status === "unconfigured" ? "Wallet lookup becomes available once live data is configured." : env.message ?? "Wallet data is temporarily unavailable."}
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 rounded-xl border border-line/80 bg-bg/35 p-4 sm:grid-cols-4">
                <Metric label="$ELX balance" value={amount(w?.elxBalance, 0)} loading={busy} />
                <Metric
                  label="Eligibility"
                  loading={busy}
                  value={w?.eligible == null ? DASH : w.eligible ? <span className="text-accent">Eligible</span> : <span className="text-warn">Not eligible</span>}
                  hint={w?.eligibilityReason ?? undefined}
                />
                <Metric label="Share of eligible supply" value={pct(w?.shareOfEligibleSupply, 3)} loading={busy} hint="Approximate" />
                <Metric label="Distributions received" value={int(w?.distributionsReceived)} loading={busy} />
                <Metric label="Lifetime rewards" value={usd(w?.lifetimeUsd, { cents: true })} loading={busy} hint="At distribution-time prices" />
                <Metric label="Last 24 hours" value={usd(w?.usd24h, { cents: true })} loading={busy} />
                <Metric label="Next distribution" value={w?.estimatedNextUsd != null ? `≈ ${usd(w.estimatedNextUsd, { cents: true })}` : DASH} loading={busy} hint="Estimate only. May change before distribution." />
                <div className="flex items-end justify-start sm:justify-end">
                  <Freshness env={env} failed={failed} fetchedAt={fetchedAt} />
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Per-asset breakdown + donut */}
      <div className="mt-5 grid flex-1 grid-cols-1 items-center gap-6 sm:grid-cols-[1fr_200px]">
        <ul className="divide-y divide-line-soft">
          {cfg.basket.map((t) => {
            const r = w?.tokens.find((x) => x.symbol === t.symbol);
            return (
              <li key={t.symbol} className="flex items-center justify-between gap-3 py-3">
                <span className="flex items-center gap-3 text-[14px] font-semibold">
                  <TokenIcon symbol={t.symbol} className="h-5 w-5" style={{ color: TOKEN_COLORS[t.symbol] }} />
                  {t.symbol}
                </span>
                {busy ? (
                  <Skeleton className="h-4 w-24" />
                ) : r ? (
                  <span className="text-right">
                    <span className="num block text-[14px] text-fg">{amount(r.amount, 4)}</span>
                    <span className="num block text-[11px] text-muted">
                      {usd(r.usdAtDistribution, { cents: true })} received · {usd(r.usdNow, { cents: true })} now
                    </span>
                  </span>
                ) : (
                  <span className="text-muted">{DASH}</span>
                )}
              </li>
            );
          })}
        </ul>
        <div className={`relative mx-auto h-[180px] w-[180px] ${w ? "" : "hidden sm:block"}`}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={slices} dataKey="value" nameKey="symbol" innerRadius="68%" outerRadius="96%" paddingAngle={1.6} stroke="none" startAngle={90} endAngle={-270}>
                {slices.map((s) => (
                  <Cell key={s.symbol} fill={TOKEN_COLORS[s.symbol]} fillOpacity={hasRewards ? 0.95 : 0.22} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-[11px] tracking-[0.14em] text-muted">TOTAL REWARDS</span>
            <span className="num mt-1 text-[18px] font-semibold">{w ? usd(w.lifetimeUsd, { cents: true }) : DASH}</span>
          </div>
        </div>
      </div>

      {/* Personal history */}
      {w && w.history.length > 0 && (
        <div className="mt-4 border-t border-line/70 pt-4">
          <button type="button" onClick={() => setShowHistory((s) => !s)} aria-expanded={showHistory} className="flex w-full items-center justify-between text-[13px] font-medium text-fg/90 hover:text-fg">
            Reward history <span className="text-muted">{showHistory ? "Hide" : `Show ${Math.min(w.history.length, 200)}`}</span>
          </button>
          <AnimatePresence initial={false}>
            {showHistory && (
              <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="mt-2 max-h-[320px] overflow-y-auto overflow-x-hidden pr-1">
                {w.history.map((h, i) => (
                  <li key={`${h.txHash}-${h.symbol}-${i}`} className="grid grid-cols-[1fr_auto_auto] items-center gap-3 border-t border-line-soft py-2 text-[12px] first:border-t-0">
                    <span className="min-w-0 truncate text-muted">
                      {h.round != null ? <span className="num text-fg/85">#{h.round}</span> : "Pending"} · {dateTime(h.at)}
                    </span>
                    <span className="num text-right">
                      {amount(h.amount, 4)} <span className="text-muted">{h.symbol}</span>
                    </span>
                    <TxLink url={h.txUrl} hash={h.txHash} />
                  </li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </div>
      )}
    </Card>
  );
}
