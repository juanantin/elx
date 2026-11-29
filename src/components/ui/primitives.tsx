"use client";
import { motion } from "framer-motion";
import { useEffect, useState, type ReactNode } from "react";
import { relative } from "@/lib/format";
import type { ApiEnvelope, BasketSymbol } from "@/lib/types";

/** Five tones of the Elysium cyan family, one per basket asset. */
export const TOKEN_COLORS: Record<BasketSymbol, string> = {
  VOLTA: "#00D9ED",
  MONTRA: "#65C8DF",
  LIQUIDV: "#2A9FB8",
  POCKET: "#A8EEF7",
  BLOB: "#1D6F86",
};

export function ArrowUpRight({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 11 11 5M6 5h5v5" />
    </svg>
  );
}

export function Card({ children, className = "", lit = false, as: Tag = "div", ...rest }: { children: ReactNode; className?: string; lit?: boolean; as?: "div" | "section" | "article" } & Record<string, unknown>) {
  return (
    <Tag className={`surface ${lit ? "surface-lit" : ""} ${className}`} {...rest}>
      {children}
    </Tag>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <span aria-hidden className={`skeleton inline-block ${className}`} />;
}

/** Segmented control with a sliding indicator. */
export function Segmented<T extends string>({ options, value, onChange, label }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  const [id] = useState(() => Math.random().toString(36).slice(2));
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {value === o.value && (
            <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-full bg-accent/12 ring-1 ring-accent/40" transition={{ type: "spring", bounce: 0.15, duration: 0.45 }} />
          )}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

const STATUS_COPY: Record<string, { label: string; tone: "ok" | "muted" | "warn" | "demo" }> = {
  ok: { label: "Live", tone: "ok" },
  demo: { label: "Demo data", tone: "demo" },
  prelaunch: { label: "Awaiting launch", tone: "muted" },
  unconfigured: { label: "Awaiting configuration", tone: "muted" },
  unavailable: { label: "Temporarily unavailable", tone: "warn" },
  error: { label: "Unavailable", tone: "warn" },
};

export function StatusDot({ tone }: { tone: "ok" | "muted" | "warn" | "demo" }) {
  const c = { ok: "bg-accent", muted: "bg-muted/60", warn: "bg-warn", demo: "bg-warn" }[tone];
  return (
    <span className="relative inline-flex h-1.5 w-1.5">
      {tone === "ok" && <span className="absolute inset-0 animate-ping rounded-full bg-accent/60" />}
      <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${c}`} />
    </span>
  );
}

/** Small status + freshness line shown on each data panel. */
export function Freshness({ env, failed, fetchedAt }: { env: ApiEnvelope<unknown> | null; failed?: boolean; fetchedAt?: number | null }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 15_000);
    return () => clearInterval(t);
  }, []);
  if (!env) return null;
  const syncing = env.status === "unavailable" && env.message?.startsWith("Syncing");
  const s = syncing ? { label: "Syncing with the chain", tone: "muted" as const } : STATUS_COPY[failed ? "unavailable" : env.status] ?? STATUS_COPY.error;
  const tone = env.stale && s.tone === "ok" ? "warn" : s.tone;
  const updated = env.updatedAt ?? (fetchedAt ? new Date(fetchedAt).toISOString() : null);
  return (
    <span className="inline-flex items-center gap-2 text-[11px] text-muted" title={env.missing?.length ? `Missing: ${env.missing.join(", ")}` : undefined}>
      <StatusDot tone={tone} />
      <span>
        {env.stale && env.status === "ok" ? "Delayed" : s.label}
        {updated && (env.status === "ok" || env.status === "demo") ? ` · updated ${relative(updated)}` : ""}
        {failed && env.data ? " · showing last data" : ""}
      </span>
    </span>
  );
}

export function SectionTitle({ eyebrow, title, children, id }: { eyebrow?: string; title: string; children?: ReactNode; id?: string }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div>
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h2 id={id} className="text-[22px] font-semibold tracking-[-0.01em] text-fg sm:text-[26px]">
          {title}
        </h2>
      </div>
      {children}
    </div>
  );
}

export function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay }}
    >
      {children}
    </motion.div>
  );
}

export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [state, setState] = useState<"idle" | "ok" | "fail">("idle");
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setState("ok");
        } catch {
          setState("fail");
        }
        setTimeout(() => setState("idle"), 1600);
      }}
      className="rounded-full border border-line px-3 py-1 text-[11px] font-medium text-muted transition-colors hover:border-accent/60 hover:text-fg"
      aria-live="polite"
    >
      {state === "ok" ? "Copied" : state === "fail" ? "Copy failed" : label}
    </button>
  );
}

export function TxLink({ url, hash, className = "" }: { url: string | null; hash?: string | null; className?: string }) {
  if (!url) {
    return (
      <span className={`inline-flex text-muted/50 ${className}`} title={hash ? `Explorer not configured · ${hash}` : "Explorer link unavailable"}>
        <ArrowUpRight />
      </span>
    );
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={`inline-flex text-accent transition-colors hover:text-fg ${className}`} aria-label="View transaction on explorer">
      <ArrowUpRight />
    </a>
  );
}
