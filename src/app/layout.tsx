import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import "./globals.css";

const siteUrl = process.env.SITE_URL ?? "http://localhost:3000";
const title = "Elysium Index ($ELX) — One token. One ecosystem.";
const description = "Hold $ELX and receive rewards in five Elysium ecosystem tokens: VOLTA, MONTRA, LIQUIDV, POCKET and BLOB.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description,
  applicationName: "Elysium Index",
  openGraph: { type: "website", title, description, siteName: "Elysium Index", url: "/" },
  twitter: { card: "summary_large_image", title, description, site: "@elysium_index" },
  alternates: { canonical: "/" },
};

export const viewport: Viewport = {
  themeColor: "#041016",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
