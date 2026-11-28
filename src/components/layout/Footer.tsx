import { Lockup } from "@/components/brand/Mark";
import { XIcon } from "./Nav";

export function Footer({ xUrl, explorerUrl }: { xUrl: string; explorerUrl: string | null }) {
  return (
    <footer className="border-t border-line/60">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-4 py-10 sm:px-6 md:flex-row md:items-start md:justify-between">
        <div className="max-w-[440px]">
          <Lockup />
          <p className="mt-4 text-[12px] leading-relaxed text-muted">
            $ELX distributes ecosystem tokens purchased with trading fees. Rewards depend on trading activity and market conditions and are not guaranteed. Nothing on this site is financial advice. Reward values are shown at distribution-time prices unless stated otherwise.
          </p>
        </div>
        <div className="flex flex-col gap-3 text-[13px] md:items-end">
          <a href={xUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-fg/85 hover:text-fg">
            <XIcon /> @elysium_index
          </a>
          {explorerUrl && (
            <a href={explorerUrl} target="_blank" rel="noopener noreferrer" className="text-fg/85 hover:text-fg">
              Elysium explorer
            </a>
          )}
          <p className="text-[12px] text-muted">Market data: DexScreener · On-chain data: Elysium RPC</p>
          <p className="text-[12px] text-muted">© {new Date().getFullYear()} Elysium Index</p>
        </div>
      </div>
    </footer>
  );
}
