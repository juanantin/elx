/**
 * Verified $ELX deployment on Elysium (chain 99901).
 *
 * Every value here was confirmed on-chain on 2026-11-28, starting from the
 * contract address published by the team:
 *  - ELX: Elysium Index (ELX), 18 decimals, minted at block 12,259,853.
 *  - Fees are taken by Volta's fee contract (0x3ab8…e5dc) and paid out in
 *    KNTQ: 70% to the $ELX fee collector (0xb074…f4ba), which forwards it
 *    to the $ELX distributor (0xc965…ecec5).
 *  - The distributor swaps KNTQ for the five basket tokens (the token
 *    contracts below are the ones it actually buys) and sends them to
 *    holders. Its `excluded(address)` view lists ineligible wallets.
 *
 * Environment variables with the same names always take precedence.
 */
export const DEPLOYMENT: Record<string, string> = {
  SITE_MODE: "live",
  CHAIN_ID: "99901",
  CHAIN_NAME: "Elysium",
  RPC_URL: "https://rpc.elysium.kinetiq.xyz",

  ELX_ADDRESS: "0x6e952c2d36c794a8883e4dc1182A23f42782538b",
  ELX_DECIMALS: "18",
  ELX_DEPLOYMENT_BLOCK: "12259853",
  ELX_TRADE_URL: "https://www.volta.family/token/0x6e952c2d36c794a8883e4dc1182A23f42782538b",
  // Uniswap v4 ELX/KNTQ pool
  ELX_MARKET_PAIR_ADDRESS: "0x7bd92eb510b6aad1ed1fd5a6a6e5fbb2f0e30c8cd9d88e7552aae5e32dd71b58",

  // The pot is the KNTQ waiting in the fee collector plus the distributor.
  FEE_COLLECTOR_ADDRESS: "0xb074897161e8b00d97d3f4163f73de12f7b8f4ba,0xc965f84d5e3d7def2f550a1dcbc44e117f3ecec5",
  DISTRIBUTOR_ADDRESSES: "0xc965f84d5e3d7def2f550a1dcbc44e117f3ecec5",
  DISTRIBUTOR_EXCLUDED_FUNCTION: "excluded(address)",
  EXCLUDED_WALLETS: [
    "0xe2e105d3f7209a9da11f83ccf3e7398a753823f1", // Uniswap v4 PoolManager (liquidity)
    "0x3ab88ddc3cf2a012af88b60828edb4553697e5dc", // Volta fee contract
    "0xb074897161e8b00d97d3f4163f73de12f7b8f4ba", // $ELX fee collector
    "0xc965f84d5e3d7def2f550a1dcbc44e117f3ecec5", // $ELX distributor
    "0x000000000000000000000000000000000000dEaD", // burn
  ].join(","),

  POT_ASSET_ADDRESS: "0xe45a355d9e9cAd2aD85F2d03E3eE3102A036acF0", // KNTQ
  POT_ASSET_SYMBOL: "KNTQ",
  POT_ASSET_DECIMALS: "18",

  TOKEN_VOLTA_ADDRESS: "0x0f79931689Af199e7CF868ed1107bBA2C83c68f7",
  TOKEN_MONTRA_ADDRESS: "0x063F7Cc5339f92a5FD7BaF3D22233044FdA1F327",
  TOKEN_LIQUIDV_ADDRESS: "0xd12609Ddb1CD18280C7C14fB2CB5091CFEa37f2D",
  TOKEN_POCKET_ADDRESS: "0xF0394d1E25BE152C9746791f5DA3B287743f0E52",
  TOKEN_BLOB_ADDRESS: "0x547A2a9C5AF6E4372EAD794e80EaF3F42dbBaaaC",

  // Payout batches land seconds apart; rounds are minutes apart.
  ROUND_GAP_SECONDS: "60",
  INDEXER_CONFIRMATIONS: "3",
  // The Elysium RPC serves wide log ranges; ranges shrink automatically if not.
  INDEXER_MAX_BLOCK_RANGE: "500000",
  INDEXER_MAX_BLOCKS_PER_RUN: "5000000",
  STALE_AFTER_SECONDS: "300",
};
