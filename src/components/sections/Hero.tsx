"use client";
import { motion, useReducedMotion } from "framer-motion";
import { Emblem3D } from "@/components/brand/Emblem3D";
import { BuyButton } from "@/components/layout/Nav";
import { CopyButton, StatusDot } from "@/components/ui/primitives";
import { shortAddr } from "@/lib/format";
import type { PublicConfig } from "@/lib/types";

/** Abstract curved glass surfaces with luminous edges, after the brand mockup. */
function Beam({ d, w = 1.2, glow = 10, o = 1, id }: { d: string; w?: number; glow?: number; o?: number; id: string }) {
  return (
    <g opacity={o}>
      <path d={d} fill="none" stroke="#00D9ED" strokeOpacity="0.35" strokeWidth={glow} filter="url(#hb-blur-lg)" />
      <path d={d} fill="none" stroke={`url(#${id})`} strokeWidth={w * 2.2} filter="url(#hb-blur-sm)" />
      <path d={d} fill="none" stroke={`url(#${id})`} strokeWidth={w} />
    </g>
  );
}

function HeroBackdrop() {
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1440 780" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <linearGradient id="hb-a" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#00D9ED" stopOpacity="0" />
          <stop offset="0.45" stopColor="#3FE6F7" stopOpacity="0.9" />
          <stop offset="0.75" stopColor="#E8FEFF" stopOpacity="1" />
          <stop offset="1" stopColor="#00D9ED" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id="hb-b" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E8FEFF" stopOpacity="0.9" />
          <stop offset="0.5" stopColor="#00D9ED" stopOpacity="0.55" />
          <stop offset="1" stopColor="#00D9ED" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="hb-sheet" x1="0.2" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor="#0E4552" stopOpacity="0" />
          <stop offset="0.55" stopColor="#0E4552" stopOpacity="0.55" />
          <stop offset="1" stopColor="#00D9ED" stopOpacity="0.22" />
        </linearGradient>
        <linearGradient id="hb-sheet2" x1="1" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor="#0B3A46" stopOpacity="0.85" />
          <stop offset="1" stopColor="#041016" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="hb-glow" cx="0.76" cy="0.36" r="0.45">
          <stop offset="0" stopColor="#00D9ED" stopOpacity="0.28" />
          <stop offset="0.5" stopColor="#00D9ED" stopOpacity="0.07" />
          <stop offset="1" stopColor="#00D9ED" stopOpacity="0" />
        </radialGradient>
        <filter id="hb-blur-lg" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
        <filter id="hb-blur-sm" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="2" />
        </filter>
      </defs>
      <rect width="1440" height="780" fill="url(#hb-glow)" />
      {/* upper-right glass sheet */}
      <path d="M1040 -10 C 1110 120, 1240 200, 1440 240 L1440 -10 Z" fill="url(#hb-sheet2)" />
      <Beam id="hb-b" d="M1040 -10 C 1110 120, 1240 200, 1440 240" w={1} o={0.85} />
      {/* main sweeping surface rising behind the emblem */}
      <path d="M640 780 C 900 560, 1160 400, 1440 300 L1440 780 Z" fill="url(#hb-sheet)" />
      <Beam id="hb-a" d="M640 780 C 900 560, 1160 400, 1440 300" w={1.6} glow={16} />
      {/* thin diagonal light from the top */}
      <Beam id="hb-b" d="M1180 -10 C 1080 110, 900 260, 560 470" w={0.8} glow={8} o={0.75} />
      <Beam id="hb-a" d="M300 780 C 620 690, 980 600, 1440 520" w={0.6} glow={6} o={0.35} />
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
          <Emblem3D />
        </motion.div>
      </div>
    </section>
  );
}
