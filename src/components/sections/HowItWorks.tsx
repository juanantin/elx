import { Mark } from "@/components/brand/Mark";
import { bps } from "@/lib/format";
import type { PublicConfig } from "@/lib/types";

function StepIcon({ i }: { i: number }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const paths = [
    // trade: bars
    <g key="0" {...common}>
      <path d="M6 17v-4M10.5 17V9M15 17v-6M19.5 17V6" />
    </g>,
    // fees: stacked layers
    <g key="1" {...common}>
      <path d="m12 4 8 4-8 4-8-4 8-4Z" />
      <path d="m4 12 8 4 8-4M4 16l8 4 8-4" />
    </g>,
    null,
    // holders
    <g key="3" {...common}>
      <circle cx="9" cy="9" r="3" />
      <path d="M3.5 19c.6-3 2.8-4.5 5.5-4.5s4.9 1.5 5.5 4.5" />
      <circle cx="16.5" cy="8" r="2.4" />
      <path d="M16 13.2c2.4 0 4.1 1.3 4.6 3.8" />
    </g>,
  ];
  return (
    <span className="grid h-14 w-14 place-items-center rounded-full border border-accent/30 bg-gradient-to-b from-accent/10 to-transparent text-accent shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_0_24px_-8px_rgba(0,217,237,0.5)]">
      {i === 2 ? (
        <Mark className="h-7 w-7" />
      ) : (
        <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden>
          {paths[i]}
        </svg>
      )}
    </span>
  );
}

export function HowItWorks({ cfg }: { cfg: PublicConfig }) {
  const fee = cfg.tradingFeeBps != null ? ` (${bps(cfg.tradingFeeBps)} fee)` : "";
  const steps = [
    { title: "Trade $ELX", sub: `Every buy and sell${fee}` },
    { title: "Collect trading fees", sub: "Fees build the reward pot" },
    { title: "Purchase five ecosystem tokens", sub: "VOLTA, MONTRA, LIQUIDV, POCKET, BLOB" },
    { title: "Distribute to holders", sub: "Sent directly to eligible wallets" },
  ];
  return (
    <section id="how-it-works" aria-labelledby="how-title" className="relative isolate overflow-hidden border-t border-line/60">
      <svg className="pointer-events-none absolute inset-0 -z-10 h-full w-full" viewBox="0 0 1440 420" preserveAspectRatio="none" aria-hidden>
        <defs>
          <linearGradient id="hw-l" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#00D9ED" stopOpacity="0.7" />
            <stop offset="0.5" stopColor="#00D9ED" stopOpacity="0.08" />
            <stop offset="1" stopColor="#00D9ED" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="hw-f" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0A2A34" stopOpacity="0.8" />
            <stop offset="1" stopColor="#041016" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M0 70 C 260 6, 520 0, 1440 0 L1440 420 L0 420 Z" fill="url(#hw-f)" />
        <path d="M0 70 C 260 6, 520 0, 1440 0" fill="none" stroke="url(#hw-l)" strokeWidth="1.2" />
      </svg>

      <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[320px_1fr] lg:gap-12 lg:py-20">
        <div className="lg:border-r lg:border-line/70 lg:pr-10">
          <p className="eyebrow mb-3">How it works</p>
          <h2 id="how-title" className="text-[28px] font-semibold leading-tight tracking-[-0.02em]">
            The Elysium Flywheel
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-fg/80">
            Every $ELX trade contributes to the rewards mechanism. Trading fees are used to purchase five Elysium ecosystem assets, which are distributed directly to eligible $ELX holders.
          </p>
          <p className="mt-4 text-[15px] font-medium text-accent">No managed treasury. Rewards delivered directly to holders.</p>
        </div>

        <ol className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
          {steps.map((s, i) => (
            <li key={s.title} className="relative flex items-start gap-4 lg:flex-col lg:items-center lg:text-center">
              <StepIcon i={i} />
              {i < steps.length - 1 && (
                <svg viewBox="0 0 40 10" className="absolute -right-5 top-6 hidden h-2.5 w-8 text-accent/60 lg:block" aria-hidden>
                  <path d="M0 5h36M31 1l5 4-5 4" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
              <div>
                <p className="text-[11px] font-medium tracking-[0.2em] text-muted">STEP {i + 1}</p>
                <p className="mt-1 text-[16px] font-semibold leading-snug">{s.title}</p>
                <p className="mt-1 text-[13px] text-muted">{s.sub}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="mx-auto max-w-[1200px] px-4 pb-14 sm:px-6">
        <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-[14px] border border-line bg-line/60 sm:grid-cols-3">
          {[
            ["Eligibility", cfg.minHolding ? `Hold at least ${Number(cfg.minHolding).toLocaleString("en-US")} $ELX` : "Hold $ELX in a non-excluded wallet"],
            ["Delivery", "Automatic. No claiming required"],
            ["Verification", "Every purchase and payout is an on-chain transaction"],
          ].map(([k, v]) => (
            <div key={k} className="bg-bg-2/90 px-5 py-4">
              <dt className="text-[11px] tracking-[0.16em] text-muted uppercase">{k}</dt>
              <dd className="mt-1 text-[14px] text-fg/90">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
