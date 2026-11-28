import { ImageResponse } from "next/og";
import { MARK_PATHS } from "@/components/brand/mark-paths";

export const alt = "Elysium Index ($ELX). One token. One ecosystem.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function TwitterImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: "radial-gradient(circle at 78% 42%, #0b3a46 0%, #041016 55%)",
          color: "#F4F8FA",
          padding: "72px 80px",
          position: "relative",
        }}
      >
        <svg width="1200" height="630" viewBox="0 0 1200 630" style={{ position: "absolute", left: 0, top: 0 }}>
          <path d="M560 630 C 760 470, 960 360, 1200 290" fill="none" stroke="#00D9ED" strokeOpacity="0.7" strokeWidth="2" />
          <path d="M960 0 C 900 80, 760 200, 520 360" fill="none" stroke="#65C8DF" strokeOpacity="0.35" strokeWidth="1.5" />
        </svg>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <svg width="64" height="64" viewBox="0 0 100 100">
              {MARK_PATHS.map((d, i) => (
                <path key={i} d={d} fill="#00D9ED" />
              ))}
            </svg>
            <div style={{ display: "flex", flexDirection: "column", fontSize: 26, letterSpacing: 6, fontWeight: 600, lineHeight: 1.05 }}>
              <span>ELYSIUM</span>
              <span>INDEX</span>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 76, fontWeight: 700, letterSpacing: -3, lineHeight: 1.02 }}>One token.</div>
            <div style={{ fontSize: 76, fontWeight: 700, letterSpacing: -3, lineHeight: 1.02 }}>One ecosystem.</div>
            <div style={{ marginTop: 26, fontSize: 28, color: "#91A8B5" }}>Hold $ELX. Earn VOLTA · MONTRA · LIQUIDV · POCKET · BLOB.</div>
          </div>
        </div>
        <svg width="330" height="330" viewBox="0 0 100 100" style={{ position: "absolute", right: 90, top: 120, opacity: 0.9 }}>
          {MARK_PATHS.map((d, i) => (
            <path key={i} d={d} fill="#00D9ED" fillOpacity="0.28" stroke="#B8F7FF" strokeOpacity="0.8" strokeWidth="0.6" />
          ))}
        </svg>
      </div>
    ),
    size,
  );
}
