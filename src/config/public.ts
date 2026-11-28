import "server-only";
import type { PublicConfig } from "@/lib/types";
import { config } from "./site";

export function getPublicConfig(): PublicConfig {
  return {
    mode: config.mode,
    elxAddress: config.elx.address,
    // Trading is only enabled once the token is live and a trade URL is set.
    tradeUrl: config.mode === "prelaunch" ? null : config.elx.tradeUrl,
    xUrl: config.xUrl,
    explorerUrl: config.chain.explorerUrl,
    tradingFeeBps: config.rewards.tradingFeeBps,
    intervalSeconds: config.rewards.intervalSeconds,
    minHolding: config.rewards.minHolding,
    potSymbol: config.rewards.pot.symbol,
    basket: config.rewards.basket.map((t) => ({ symbol: t.symbol, name: t.name, allocationBps: t.allocationBps, address: t.address })),
  };
}
