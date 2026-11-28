"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Explainer video for How It Works. Muted, looping, captions burned in.
 * Loads nothing until it is near the viewport, plays only while visible,
 * and never autoplays for visitors who prefer reduced motion.
 */
export function HowItWorksVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const [reduce, setReduce] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const rm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setReduce(rm);
    if (rm) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          if (v.preload !== "auto") v.preload = "auto";
          v.play().catch(() => {});
        } else v.pause();
      },
      { threshold: 0.35 },
    );
    io.observe(v);
    return () => io.disconnect();
  }, []);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };

  return (
    <figure className="surface surface-lit relative mx-auto max-w-[980px] overflow-hidden p-0">
      <video
        ref={ref}
        className="block aspect-[3/2] w-full rounded-[var(--radius-card)] bg-bg object-cover"
        poster="/media/how-it-works-poster.jpg"
        muted
        loop
        playsInline
        preload="none"
        controls={reduce}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        aria-label="Animation: $ELX trading fees in HYPE flow into the Elysium Index reward pot, are used to buy VOLTA, MONTRA, LIQUIDV, POCKET and BLOB, and are distributed to $ELX holders."
      >
        <source src="/media/how-it-works.webm" type="video/webm" />
        <source src="/media/how-it-works.mp4" type="video/mp4" />
      </video>
      {!reduce && (
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? "Pause video" : "Play video"}
          className="absolute bottom-3 right-3 grid h-10 w-10 place-items-center rounded-full border border-line bg-bg/70 text-fg/85 backdrop-blur transition-colors hover:border-accent/60 hover:text-fg sm:bottom-4 sm:right-4"
        >
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
            {playing ? <path d="M4 3h3v10H4zM9 3h3v10H9z" /> : <path d="M5 3l8 5-8 5z" />}
          </svg>
        </button>
      )}
    </figure>
  );
}
