import { useId } from "react";
import { MARK_PATHS, MARK_VIEWBOX } from "./mark-paths";

/** Flat brand mark for navigation, footer and small sizes. */
export function Mark({ className, title }: { className?: string; title?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox={MARK_VIEWBOX} className={className} role={title ? "img" : undefined} aria-hidden={title ? undefined : true}>
      {title ? <title>{title}</title> : null}
      <defs>
        <linearGradient id={`m${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5CF0FF" />
          <stop offset="0.55" stopColor="#00D9ED" />
          <stop offset="1" stopColor="#00AFC4" />
        </linearGradient>
      </defs>
      {MARK_PATHS.map((d, i) => (
        <path key={i} d={d} fill={`url(#m${id})`} />
      ))}
    </svg>
  );
}

/** Wordmark lockup: emblem, divider, two-line "ELYSIUM / INDEX". */
export function Lockup({ className }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-3 ${className ?? ""}`}>
      <Mark className="h-9 w-9 shrink-0 drop-shadow-[0_0_10px_rgba(0,217,237,0.35)]" />
      <span aria-hidden className="h-8 w-px bg-white/25" />
      <span className="flex flex-col text-[15px] font-semibold leading-[1.05] tracking-[0.2em] text-fg">
        <span>ELYSIUM</span>
        <span>INDEX</span>
      </span>
    </span>
  );
}

/**
 * Petal order in MARK_PATHS is lower-left, upper-left, top, upper-right,
 * lower-right. Tokens are assigned clockwise from the top petal, so each of
 * the five assets owns one element of the emblem.
 */
export const PETAL_FOR_TOKEN: Record<string, number> = { VOLTA: 2, MONTRA: 3, LIQUIDV: 4, POCKET: 0, BLOB: 1 };

/** Emblem with one element lit: the token's place in the basket. */
export function TokenMark({ symbol, className }: { symbol: string; className?: string }) {
  const lit = PETAL_FOR_TOKEN[symbol];
  return (
    <svg viewBox={MARK_VIEWBOX} className={className} aria-hidden>
      {MARK_PATHS.map((d, i) => (
        <path key={i} d={d} fill={i === lit ? "#00D9ED" : "#65C8DF"} fillOpacity={i === lit ? 1 : 0.16} />
      ))}
    </svg>
  );
}

/** Large glass emblem for the hero: translucent elements, inner bevel, lit rims. Decorative. */
export function GlassMark({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="-14 -14 128 128" className={className} aria-hidden>
      <defs>
        <linearGradient id={`gf${id}`} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stopColor="#8AF5FF" stopOpacity="0.62" />
          <stop offset="0.4" stopColor="#13C7DB" stopOpacity="0.3" />
          <stop offset="0.75" stopColor="#0A7F92" stopOpacity="0.32" />
          <stop offset="1" stopColor="#3FE6F7" stopOpacity="0.6" />
        </linearGradient>
        <linearGradient id={`gs${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="1" />
          <stop offset="0.35" stopColor="#7DEFFF" stopOpacity="0.55" />
          <stop offset="0.7" stopColor="#3BD9EC" stopOpacity="0.45" />
          <stop offset="1" stopColor="#E9FEFF" stopOpacity="1" />
        </linearGradient>
        <radialGradient id={`gc${id}`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#00D9ED" stopOpacity="0.35" />
          <stop offset="0.6" stopColor="#00D9ED" stopOpacity="0.08" />
          <stop offset="1" stopColor="#00D9ED" stopOpacity="0" />
        </radialGradient>
        <filter id={`gb${id}`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="4.5" />
        </filter>
        <filter id={`gi${id}`} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="1.6" />
        </filter>
        {MARK_PATHS.map((d, i) => (
          <clipPath key={i} id={`cp${id}${i}`}>
            <path d={d} />
          </clipPath>
        ))}
      </defs>
      <circle cx="50" cy="52" r="62" fill={`url(#gc${id})`} />
      {/* bloom */}
      <g filter={`url(#gb${id})`} opacity="0.75">
        {MARK_PATHS.map((d, i) => (
          <path key={i} d={d} fill="#00D9ED" opacity="0.55" />
        ))}
      </g>
      {MARK_PATHS.map((d, i) => (
        <g key={i}>
          <path d={d} fill="#06232C" fillOpacity="0.55" />
          <path d={d} fill={`url(#gf${id})`} />
          {/* inner bevel: a soft white stroke kept inside the element */}
          <g clipPath={`url(#cp${id}${i})`}>
            <path d={d} fill="none" stroke="#C8FBFF" strokeOpacity="0.55" strokeWidth="4.5" filter={`url(#gi${id})`} />
          </g>
          {/* crisp rim */}
          <path d={d} fill="none" stroke={`url(#gs${id})`} strokeWidth="0.7" />
        </g>
      ))}
    </svg>
  );
}
