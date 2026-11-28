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
 * Large glass emblem for the hero: translucent elements with lit edges.
 * Purely decorative.
 */
export function GlassMark({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="-12 -12 124 124" className={className} aria-hidden>
      <defs>
        <linearGradient id={`gf${id}`} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor="#7FF3FF" stopOpacity="0.55" />
          <stop offset="0.45" stopColor="#00D9ED" stopOpacity="0.22" />
          <stop offset="1" stopColor="#00D9ED" stopOpacity="0.5" />
        </linearGradient>
        <linearGradient id={`gs${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#E6FDFF" stopOpacity="0.95" />
          <stop offset="0.5" stopColor="#65C8DF" stopOpacity="0.35" />
          <stop offset="1" stopColor="#B8F7FF" stopOpacity="0.9" />
        </linearGradient>
        <radialGradient id={`gc${id}`} cx="0.5" cy="0.52" r="0.5">
          <stop offset="0" stopColor="#00D9ED" stopOpacity="0.28" />
          <stop offset="1" stopColor="#00D9ED" stopOpacity="0" />
        </radialGradient>
        <filter id={`gb${id}`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3.2" />
        </filter>
      </defs>
      <circle cx="50" cy="52" r="58" fill={`url(#gc${id})`} />
      {/* soft bloom behind the glass */}
      <g filter={`url(#gb${id})`} opacity="0.55">
        {MARK_PATHS.map((d, i) => (
          <path key={i} d={d} fill="#00D9ED" opacity="0.5" />
        ))}
      </g>
      {MARK_PATHS.map((d, i) => (
        <path key={i} d={d} fill={`url(#gf${id})`} stroke={`url(#gs${id})`} strokeWidth="0.55" />
      ))}
    </svg>
  );
}
