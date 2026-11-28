"use client";
import { MotionConfig as FMMotionConfig } from "framer-motion";

/** Honors the user's reduced-motion preference for all Framer Motion animations. */
export function MotionConfig({ children }: { children: React.ReactNode }) {
  return <FMMotionConfig reducedMotion="user">{children}</FMMotionConfig>;
}
