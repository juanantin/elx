"use client";
import { useEffect, useRef, useState } from "react";
import { GlassMark } from "./Mark";

function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * Hero emblem. Renders the SVG glass mark immediately, then upgrades to the
 * real-time 3D glass emblem once three.js has loaded (after first paint).
 * Falls back to the SVG when WebGL is unavailable.
 */
export function Emblem3D({ className }: { className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!host.current || !webglAvailable()) return;
    const animate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let disposed = false;
    let handle: { dispose: () => void } | null = null;
    const start = () =>
      import("./emblem-scene").then(({ mountEmblem }) => {
        if (disposed || !host.current) return;
        handle = mountEmblem(host.current, { animate, onReady: () => setReady(true) });
      });
    // Defer until the browser is idle so the dashboard renders first.
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(start, { timeout: 1500 });
    else setTimeout(start, 300);
    return () => {
      disposed = true;
      handle?.dispose();
    };
  }, []);

  return (
    <div className={`relative ${className ?? ""}`}>
      <div className={`transition-opacity duration-700 ${ready ? "opacity-0" : "opacity-100"}`}>
        <GlassMark className="h-auto w-full drop-shadow-[0_0_40px_rgba(0,217,237,0.25)]" />
      </div>
      <div ref={host} aria-hidden className={`absolute -inset-[14%] [filter:drop-shadow(0_0_28px_rgba(0,217,237,0.45))] transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`} />
    </div>
  );
}
