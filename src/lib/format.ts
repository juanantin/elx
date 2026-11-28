export const DASH = "—";

export function usd(n: number | null | undefined, opts: { compact?: boolean; cents?: boolean } = {}) {
  if (n == null || !Number.isFinite(n)) return DASH;
  if (opts.compact && Math.abs(n) >= 100_000) {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 2 }).format(n);
  }
  const small = Math.abs(n) > 0 && Math.abs(n) < 1;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: opts.cents || small ? 2 : 0,
    maximumFractionDigits: small ? 4 : opts.cents ? 2 : 0,
  }).format(n);
}

/** Token prices can be tiny; keep 4 significant digits. */
export function price(n: number | null | undefined) {
  if (n == null || !Number.isFinite(n)) return DASH;
  if (n >= 1) return usd(n, { cents: true });
  return "$" + n.toPrecision(4).replace(/\.?0+$/, "");
}

export function int(n: number | null | undefined) {
  if (n == null || !Number.isFinite(n)) return DASH;
  return new Intl.NumberFormat("en-US").format(n);
}

/** Decimal string token amount -> readable, without float loss for big ints. */
export function amount(s: string | null | undefined, maxFrac = 2) {
  if (s == null) return DASH;
  const [i, f = ""] = s.split(".");
  const neg = i.startsWith("-");
  const intPart = (neg ? i.slice(1) : i).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  let frac = f.slice(0, maxFrac).replace(/0+$/, "");
  // Show something meaningful for very small amounts.
  if (intPart === "0" && !frac && /[1-9]/.test(f)) {
    const firstSig = f.search(/[1-9]/);
    frac = f.slice(0, Math.min(firstSig + 3, 18)).replace(/0+$/, "");
  }
  return (neg ? "-" : "") + intPart + (frac ? "." + frac : "");
}

export function compactAmount(s: string | null | undefined) {
  if (s == null) return DASH;
  const n = Number(s);
  if (n >= 1_000_000) return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }).format(n);
  return amount(s, n >= 1000 ? 0 : 2);
}

export function pct(n: number | null | undefined, digits = 1) {
  if (n == null || !Number.isFinite(n)) return DASH;
  return `${(n * 100).toFixed(digits)}%`;
}

export function bps(n: number) {
  return `${(n / 100).toFixed(n % 100 === 0 ? 0 : 2)}%`;
}

export function dateTime(iso: string | null | undefined) {
  if (!iso) return DASH;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
}

export function relative(iso: string | number | null | undefined) {
  if (iso == null) return DASH;
  const t = typeof iso === "number" ? iso : new Date(iso).getTime();
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 10) return "just now";
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export const shortAddr = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
