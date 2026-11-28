import { MotionConfig } from "@/components/ui/MotionConfig";
import { Footer } from "@/components/layout/Footer";
import { Nav } from "@/components/layout/Nav";
import { AssetStrip } from "@/components/sections/AssetStrip";
import { BasketBreakdown } from "@/components/sections/BasketBreakdown";
import { DistributionHistory } from "@/components/sections/DistributionHistory";
import { GlobalStats } from "@/components/sections/GlobalStats";
import { Hero } from "@/components/sections/Hero";
import { HistoryChart } from "@/components/sections/HistoryChart";
import { HowItWorks } from "@/components/sections/HowItWorks";
import { Market } from "@/components/sections/Market";
import { NextDistribution } from "@/components/sections/NextDistribution";
import { YourRewards } from "@/components/sections/YourRewards";
import { Reveal } from "@/components/ui/primitives";
import { getPublicConfig } from "@/config/public";

// Config is read from the environment at request time so a launch only
// needs an env change + redeploy, never a code change.
export const dynamic = "force-dynamic";

export default function Home() {
  const cfg = getPublicConfig();
  return (
    <MotionConfig>
      {cfg.mode === "demo" && (
        <div role="note" className="fixed inset-x-0 bottom-0 z-[60] border-t border-warn/40 bg-[#2a2310]/95 px-4 py-2 text-center text-[12px] text-warn backdrop-blur">
          Demo data. All figures on this page are generated for design review and are not real.
        </div>
      )}
      <a href="#dashboard" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-bg">
        Skip to dashboard
      </a>
      <Nav tradeUrl={cfg.tradeUrl} xUrl={cfg.xUrl} />
      <main>
        <Hero cfg={cfg} />
        <AssetStrip basket={cfg.basket} />

        <section id="dashboard" aria-label="Rewards dashboard" className="mx-auto max-w-[1200px] space-y-4 px-4 pt-8 sm:px-6 sm:pt-10">
          <Reveal>
            <NextDistribution cfg={cfg} />
          </Reveal>
          <Reveal delay={0.05}>
            <GlobalStats />
          </Reveal>
        </section>

        <section id="rewards" aria-label="Your rewards and distribution history" className="mx-auto grid max-w-[1200px] grid-cols-1 gap-4 px-4 pt-4 sm:px-6 xl:grid-cols-[1.08fr_1fr]">
          <Reveal>
            <YourRewards cfg={cfg} />
          </Reveal>
          <Reveal delay={0.05}>
            <DistributionHistory />
          </Reveal>
        </section>

        <section aria-label="Reward analytics" className="mx-auto grid max-w-[1200px] grid-cols-1 gap-4 px-4 pt-4 sm:px-6">
          <Reveal>
            <BasketBreakdown cfg={cfg} />
          </Reveal>
          <Reveal>
            <HistoryChart />
          </Reveal>
          <Reveal>
            <Market cfg={cfg} />
          </Reveal>
        </section>

        <div className="h-16" />
        <HowItWorks cfg={cfg} />
      </main>
      <Footer xUrl={cfg.xUrl} explorerUrl={cfg.explorerUrl} />
      {cfg.mode === "demo" && <div className="h-10" />}
    </MotionConfig>
  );
}
