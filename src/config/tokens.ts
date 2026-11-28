/**
 * The five ecosystem assets in the $ELX reward basket.
 *
 * Contract addresses are NOT hardcoded: each one is read from its own
 * environment variable and stays empty until it is confirmed by the team.
 * Allocations are in basis points (10000 = 100%) and default to an equal
 * 20% split, overridable per token.
 */
export type BasketSymbol = "VOLTA" | "MONTRA" | "LIQUIDV" | "POCKET" | "BLOB";

export interface BasketTokenDef {
  symbol: BasketSymbol;
  name: string;
  /** Env var holding the token contract address. */
  addressEnv: string;
  /** Env var holding the allocation in basis points. */
  allocationEnv: string;
  /** Env var holding the token decimals (defaults to 18). */
  decimalsEnv: string;
}

export const BASKET: readonly BasketTokenDef[] = [
  { symbol: "VOLTA", name: "Volta", addressEnv: "TOKEN_VOLTA_ADDRESS", allocationEnv: "TOKEN_VOLTA_ALLOCATION_BPS", decimalsEnv: "TOKEN_VOLTA_DECIMALS" },
  { symbol: "MONTRA", name: "Montra", addressEnv: "TOKEN_MONTRA_ADDRESS", allocationEnv: "TOKEN_MONTRA_ALLOCATION_BPS", decimalsEnv: "TOKEN_MONTRA_DECIMALS" },
  { symbol: "LIQUIDV", name: "LiquidV", addressEnv: "TOKEN_LIQUIDV_ADDRESS", allocationEnv: "TOKEN_LIQUIDV_ALLOCATION_BPS", decimalsEnv: "TOKEN_LIQUIDV_DECIMALS" },
  { symbol: "POCKET", name: "Pocket", addressEnv: "TOKEN_POCKET_ADDRESS", allocationEnv: "TOKEN_POCKET_ALLOCATION_BPS", decimalsEnv: "TOKEN_POCKET_DECIMALS" },
  { symbol: "BLOB", name: "Blob", addressEnv: "TOKEN_BLOB_ADDRESS", allocationEnv: "TOKEN_BLOB_ALLOCATION_BPS", decimalsEnv: "TOKEN_BLOB_DECIMALS" },
] as const;

export const BASKET_SYMBOLS = BASKET.map((t) => t.symbol);
