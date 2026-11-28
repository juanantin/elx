"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Explainer video for How It Works. Muted, looping, captions burned in.
 * Loads nothing until it is near the viewport, plays only while visible,
 * and never autoplays for visitors who prefer reduced motion (they get controls).
 */
export function HowItWorksVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const [reduce, setReduce] = useState(false);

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
        aria-label="Animation: $ELX trading fees in HYPE flow into the Elysium Index reward pot, are used to buy VOLTA, MONTRA, LIQUIDV, POCKET and BLOB, and are distributed to $ELX holders."
      >
        <source src="/media/how-it-works.webm" type="video/webm" />
        <source src="/media/how-it-works.mp4" type="video/mp4" />
      </video>
    </figure>
  );
}
