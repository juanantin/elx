"use client";
import { motion, useReducedMotion } from "framer-motion";
import { GlassMark } from "@/components/brand/Mark";
import { BuyButton } from "@/components/layout/Nav";
import { CopyButton, StatusDot } from "@/components/ui/primitives";
import { shortAddr } from "@/lib/format";
import type { PublicConfig } from "@/lib/types";

/** Abstract curved surfaces with lit edges, inspired by the brand mockup. */
function HeroBackdrop() {
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1440 760" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <linearGradient id="hb-edge" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#00D9ED" stopOpacity="0" />
          <stop offset="0.55" stopColor="#00D9ED" stopOpacity="0.85" />
          <stop offset="1" stopColor="#B8F7FF" stopOpacity="0.9" />
        </linearGradient>
        <linearGradient id="hb-edge2" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#00D9ED" stopOpacity="0" />
          <stop offset="0.6" stopColor="#65C8DF" stopOpacity="0.55" />
          <stop offset="1" stopColor="#00D9ED" stopOpacity="0.1" />
        </linearGradient>
        <linearGradient id="hb-surface" x1="0.3" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor="#0B3A47" stopOpacity="0" />
          <stop offset="0.6" stopColor="#0C3B48" stopOpacity="0.55" />
          <stop offset="1" stopColor="#00D9ED" stopOpacity="0.16" />
        </linearGradient>
        <radialGradient id="hb-glow" cx="0.74" cy="0.34" r="0.42">
          <stop offset="0" stopColor="#00D9ED" stopOpacity="0.16" />
          <stop offset="1" stopColor="#00D9ED" stopOpacity="0" />
        </radialGradient>
        <filter id="hb-soft" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
      </defs>
      <rect width="1440" height="760" fill="url(#hb-glow)" />
      {/* large sweeping surface on the right */}
      <path d="M760 760 C 980 560, 1180 420, 1440 330 L1440 760 Z" fill="url(#hb-surface)" />
      <path d="M760 760 C 980 560, 1180 420, 1440 330" fill="none" stroke="url(#hb-edge)" strokeWidth="1.4" />
      <path d="M760 760 C 980 560, 1180 420, 1440 330" fill="none" stroke="url(#hb-edge)" strokeWidth="5" opacity="0.35" filter="url(#hb-soft)" />
      {/* diagonal light ribbon from the top */}
      <path d="M1000 -20 C 1080 140, 1180 230, 1440 300" fill="none" stroke="url(#hb-edge2)" strokeWidth="1" />
      <path d="M1160 -20 C 1080 90, 920 230, 600 420" fill="none" stroke="url(#hb-edge2)" strokeWidth="1" opacity="0.7" />
      <path d="M1160 -20 C 1080 90, 920 230, 600 420" fill="none" stroke="#00D9ED" strokeOpacity="0.18" strokeWidth="6" filter="url(#hb-soft)" />
    </svg>
  );
}

export function Hero({ cfg }: { cfg: PublicConfig }) {
  const reduce = useReducedMotion();
  const ease = [0.22, 1, 0.36, 1] as const;
  const statusLabel = cfg.mode === "prelaunch" ? "Awaiting launch" : cfg.mode === "demo" ? "Demo mode" : "Live on Elysium";
  return (
    <section id="top" className="relative isolate overflow-hidden pt-[72px]">
      <div className="absolute inset-0 -z-10">
        <HeroBackdrop />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-bg" />
      </div>

      <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-6 px-4 pb-8 pt-6 sm:px-6 md:grid-cols-[1fr_300px] lg:grid-cols-[1fr_380px] md:pb-14 md:pt-14">
        <motion.div initial={reduce ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease }} className="relative z-10 order-2 md:order-1">
          <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="text-[12px] font-medium tracking-[0.42em] text-fg/85">ELYSIUM INDEX</p>
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-bg/50 px-2.5 py-1 text-[11px] text-muted">
              <StatusDot tone={cfg.mode === "live" ? "ok" : cfg.mode === "demo" ? "demo" : "muted"} />
              {statusLabel}
            </span>
          </div>
          <h1 className="text-[40px] font-semibold leading-[1.02] tracking-[-0.035em] text-fg sm:text-[52px] lg:whitespace-nowrap lg:text-[64px]">
            One token.
            <br className="lg:hidden" /> One ecosystem.
          </h1>
          <p className="mt-5 max-w-[520px] text-[16px] leading-relaxed text-fg/80 sm:text-[18px]">
            Hold $ELX and earn five Elysium ecosystem tokens through trading fees.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <BuyButton tradeUrl={cfg.tradeUrl} variant="primary" className="h-12 px-7 text-[16px]" />
            <a href="#dashboard" className="btn btn-outline h-12 px-7 text-[16px] font-medium">
              Explore Rewards
            </a>
          </div>
          <div className="mt-7 flex min-h-8 flex-wrap items-center gap-3 text-[12px]">
            <span className="eyebrow !text-[10px]">Contract</span>
            {cfg.elxAddress ? (
              <>
                <code className="num rounded-md border border-line bg-bg/60 px-2.5 py-1 font-mono text-[12px] text-fg/90" title={cfg.elxAddress}>
                  <span className="sm:hidden">{shortAddr(cfg.elxAddress)}</span>
                  <span className="hidden sm:inline">{cfg.elxAddress}</span>
                </code>
                <CopyButton value={cfg.elxAddress} />
              </>
            ) : (
              <span className="text-muted">Published at launch</span>
            )}
          </div>
        </motion.div>

        <motion.div
          initial={reduce ? false : { opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.1, ease, delay: 0.1 }}
          className="relative order-1 mx-auto w-[42%] max-w-[170px] md:order-2 md:w-full md:max-w-[380px]"
        >
          <div className={reduce ? "" : "animate-[drift_9s_ease-in-out_infinite]"}>
            <GlassMark className="h-auto w-full drop-shadow-[0_0_40px_rgba(0,217,237,0.25)]" />
          </div>
        </motion.div>
      </div>
    </section>
  );
}
