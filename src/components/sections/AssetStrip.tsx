import { TokenIcon } from "@/components/brand/TokenIcon";
import type { PublicConfig } from "@/lib/types";

/** The five basket assets, set in type only (no unverified logos). */
export function AssetStrip({ basket }: { basket: PublicConfig["basket"] }) {
  return (
    <div className="mx-auto max-w-[1200px] px-4 sm:px-6" aria-label="Reward basket assets">
      <ul className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-y border-line/70 py-4 text-[12px] font-medium tracking-[0.32em] text-fg/80 sm:justify-between sm:text-[13px]">
        {basket.flatMap((t, i) => [
          <li key={t.symbol} className="flex items-center gap-2.5"><TokenIcon symbol={t.symbol} className="h-[18px] w-[18px] text-accent" />{t.symbol}</li>,
          ...(i < basket.length - 1 ? [<li key={`d${i}`} aria-hidden className="text-accent/60">·</li>] : []),
        ])}
      </ul>
    </div>
  );
}
