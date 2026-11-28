import { formatUnits } from "viem";

/** Raw integer string -> exact decimal string. */
export const rawToDecimal = (raw: string | bigint, decimals: number) => formatUnits(BigInt(raw), decimals);

/**
 * Raw integer string -> JS number, for USD math and charts only.
 * Exact amounts are always kept as strings; this is for display-level math.
 */
export const rawToNumber = (raw: string | bigint, decimals: number) => Number(formatUnits(BigInt(raw), decimals));

export const sumRaw = (values: (string | null | undefined)[]) =>
  values.reduce<bigint>((s, v) => s + BigInt(v ?? "0"), 0n);
