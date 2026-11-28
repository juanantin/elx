"use client";
import { useId } from "react";

/**
 * Minimalist icon set for the five basket tokens, redrawn on a 24px grid
 * from each project's official logo (VOLTA star ring, MONTRA mark, LIQUIDV V,
 * POCKET badger and arrow, BLOB). Single-color: they inherit currentColor.
 * Inner details use the page background color (#041016) as a cut-out.
 */
const ICONS: Record<string, string> = {
  "VOLTA": "<circle cx='12' cy='12' r='10.2' fill='none' stroke='currentColor' stroke-width='1.1' stroke-dasharray='0.9 1.1' opacity='.75'/><circle cx='12' cy='12' r='8.1' fill='none' stroke='currentColor' stroke-width='0.9' opacity='.55'/><path fill='currentColor' d='M12 4.6C12.45 10.3 13.7 11.55 19.4 12C13.7 12.45 12.45 13.7 12 19.4C11.55 13.7 10.3 12.45 4.6 12C10.3 11.55 11.55 10.3 12 4.6Z'/>",
  "MONTRA": "<defs><clipPath id='mc'><rect x='3.5' y='4' width='17' height='16' rx='0.6'/></clipPath></defs><g clip-path='url(#mc)' stroke='currentColor'><path d='M2 12h20' stroke-width='3.8'/><path d='M2.5 2.6 21.5 21.4M21.5 2.6 2.5 21.4' stroke-width='4.6'/></g>",
  "LIQUIDV": "<path fill='currentColor' d='M3.2 4.2C8.4 7.4 15.6 7.4 20.8 4.2C16.4 8.9 13.6 14.2 12 20.6C10.4 14.2 7.6 8.9 3.2 4.2Z'/>",
  "POCKET": "<path d='M3 3.2 10.2 10.4' stroke='currentColor' stroke-width='1.5' stroke-linecap='round'/><path d='M3 3.2 3 6.3M3 3.2 6.1 3.2M3.9 6.9 6.7 4.1' stroke='currentColor' stroke-width='1.3' stroke-linecap='round'/><path fill='currentColor' d='M4.6 17.8C4.4 14.2 6 10.6 9.2 8.8C11.4 7.6 14 7.9 16 9.3L21.2 13.1C21.6 13.4 21.5 14 21 14.1L15.4 15.4C13.6 15.8 12.4 16.9 11.8 18.4L11.4 19.4L5.4 19.4C4.9 19.4 4.6 18.9 4.6 17.8Z'/><path d='M9.6 10.9C12.6 10.1 16.2 11.2 19.6 13.4' stroke='#041016' stroke-width='1.5' stroke-linecap='round' fill='none'/><circle cx='14.9' cy='11.6' r='0.85' fill='#041016'/>",
  "BLOB": "<path fill='currentColor' d='M6.2 20.4C4.2 20.4 3.6 18.6 4.4 16.4C5.4 13.6 6.4 10.6 6.6 7.8C6.8 4.9 8.9 3.4 12 3.4C15.1 3.4 17.2 4.9 17.4 7.8C17.6 10.6 18.6 13.6 19.6 16.4C20.4 18.6 19.8 20.4 17.8 20.4Z'/><path d='M8.6 7.2h2.3M13.1 7.2h2.3' stroke='#041016' stroke-width='1.1' stroke-linecap='round'/><path d='M10 9.4h4' stroke='#041016' stroke-width='1.4' stroke-linecap='round'/><path d='M8.2 16.8c1.6-1.2 6-1.2 7.6 0' stroke='#041016' stroke-width='1' stroke-linecap='round' fill='none' opacity='.7'/>"
};

export function TokenIcon({ symbol, className = "h-5 w-5", title, style, glow = true }: { symbol: string; className?: string; title?: string; style?: React.CSSProperties; glow?: boolean }) {
  const uid = useId().replace(/:/g, "");
  const body = (ICONS[symbol] ?? "").replace(/'mc'|#mc/g, (m) => m.replace("mc", "mc" + uid));
  return (
    <svg viewBox="0 0 24 24" className={`${glow ? "icon-glow " : ""}${className}`} style={style} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title} dangerouslySetInnerHTML={{ __html: body }} />
  );
}

/** Icon inside a round glass badge. */
export function TokenBadge({ symbol, size = "md" }: { symbol: string; size?: "sm" | "md" | "lg" }) {
  const box = { sm: "h-7 w-7", md: "h-11 w-11 sm:h-[54px] sm:w-[54px]", lg: "h-16 w-16" }[size];
  const ic = { sm: "h-4 w-4", md: "h-6 w-6 sm:h-7 sm:w-7", lg: "h-9 w-9" }[size];
  return (
    <span className={`badge badge-glow ${box} shrink-0`}>
      <TokenIcon symbol={symbol} className={ic} />
    </span>
  );
}
