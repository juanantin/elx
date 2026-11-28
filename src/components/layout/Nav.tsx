"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { Lockup } from "@/components/brand/Mark";
import { ArrowUpRight } from "@/components/ui/primitives";

const LINKS = [
  { href: "#dashboard", label: "Dashboard" },
  { href: "#rewards", label: "My Rewards" },
  { href: "#how-it-works", label: "How It Works" },
];

export function XIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path fill="currentColor" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
    </svg>
  );
}

export function BuyButton({ tradeUrl, className = "", variant = "outline" }: { tradeUrl: string | null; className?: string; variant?: "outline" | "primary" }) {
  const cls = `btn ${variant === "primary" ? "btn-primary" : "btn-outline"} ${className}`;
  if (!tradeUrl) {
    return (
      <span className={cls} aria-disabled="true" title="Trading opens at launch">
        Buy $ELX
        <span className="text-[11px] font-medium opacity-80">· Soon</span>
      </span>
    );
  }
  return (
    <a href={tradeUrl} target="_blank" rel="noopener noreferrer" className={cls}>
      Buy $ELX <ArrowUpRight className="h-4 w-4" />
    </a>
  );
}

export function Nav({ tradeUrl, xUrl }: { tradeUrl: string | null; xUrl: string }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string>("");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Highlight the section under the upper part of the viewport; none at the top.
  useEffect(() => {
    const ids = LINKS.map((l) => l.href.slice(1));
    const onScroll = () => {
      const line = window.innerHeight * 0.35;
      let current = "";
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) current = id;
      }
      if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 4) current = ids[ids.length - 1];
      setActive(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-300 ${scrolled || open ? "border-b border-line/70 bg-bg/75 backdrop-blur-xl" : "border-b border-transparent"}`}>
      <nav className="mx-auto flex h-[72px] max-w-[1200px] items-center justify-between px-4 sm:px-6" aria-label="Primary">
        <a href="#top" aria-label="Elysium Index — home" className="shrink-0">
          <Lockup />
        </a>
        <ul className="hidden items-center gap-9 md:flex">
          {LINKS.map((l) => {
            const on = active === l.href.slice(1);
            return (
              <li key={l.href}>
                <a href={l.href} className={`relative py-2 text-[15px] transition-colors ${on ? "text-accent" : "text-fg/85 hover:text-fg"}`}>
                  {l.label}
                  {on && <motion.span layoutId="nav-underline" className="absolute -bottom-0.5 left-0 right-0 h-[2px] rounded-full bg-accent" />}
                </a>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center gap-2 sm:gap-3">
          <a href={xUrl} target="_blank" rel="noopener noreferrer" aria-label="Elysium Index on X" className="grid h-10 w-10 place-items-center rounded-full text-fg/80 transition-colors hover:bg-white/5 hover:text-fg">
            <XIcon />
          </a>
          <BuyButton tradeUrl={tradeUrl} className="hidden h-10 sm:inline-flex" />
          <button type="button" className="grid h-10 w-10 place-items-center rounded-full border border-line md:hidden" aria-expanded={open} aria-controls="mobile-menu" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen((o) => !o)}>
            <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
              {open ? <path d="M5 5l10 10M15 5 5 15" /> : <path d="M3 6h14M3 10h14M3 14h14" />}
            </svg>
          </button>
        </div>
      </nav>
      <AnimatePresence>
        {open && (
          <motion.div id="mobile-menu" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden md:hidden">
            <ul className="flex flex-col gap-1 px-4 pb-5">
              {LINKS.map((l) => (
                <li key={l.href}>
                  <a href={l.href} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-3 text-[16px] text-fg/90 hover:bg-white/5">
                    {l.label}
                  </a>
                </li>
              ))}
              <li className="mt-2 px-3">
                <BuyButton tradeUrl={tradeUrl} variant="primary" className="w-full" />
              </li>
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
