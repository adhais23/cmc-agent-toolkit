/**
 * Mock fixtures — clearly labelled sample data, NOT live market data.
 *
 * Used whenever the app runs without a CMC_API_KEY (see config.ts).
 * Prices roughly mirror the 4 Dec 2026 market snapshot used by the
 * Pantauan Crypto watch; they are frozen here on purpose so tests and
 * demos are deterministic. Replace with the live client the moment a
 * real key arrives — nothing else in the code changes.
 */
import type { FearGreed, GlobalMetrics, Listing, Quote, TrendingCoin } from "./cmc-client.js";

export const FIXTURE_TIMESTAMP = "2026-12-04T05:00:00Z";

const q = (
  symbol: string,
  name: string,
  slug: string,
  rank: number,
  price: number,
  p1h: number,
  p24h: number,
  p7d: number,
  marketCap: number,
  volume24h: number,
): Listing => ({
  symbol,
  name,
  slug,
  rank,
  price,
  percentChange1h: p1h,
  percentChange24h: p24h,
  percentChange7d: p7d,
  marketCap,
  volume24h,
  lastUpdated: FIXTURE_TIMESTAMP,
});

export const FIXTURE_LISTINGS: Listing[] = [
  q("BTC", "Bitcoin", "bitcoin", 1, 52380.12, -0.4, -3.1, -8.4, 1_040_000_000_000, 28_400_000_000),
  q("ETH", "Ethereum", "ethereum", 2, 1640.55, -0.9, -4.2, -11.3, 197_500_000_000, 14_200_000_000),
  q("SOL", "Solana", "solana", 3, 70.14, 0.6, -2.8, -9.1, 38_200_000_000, 2_900_000_000),
  q("BNB", "BNB", "bnb", 4, 525.05, -0.3, -3.9, -7.6, 73_100_000_000, 1_800_000_000),
  q("XRP", "XRP", "xrp", 5, 0.8704, 0.8, -1.9, -6.2, 52_400_000_000, 2_100_000_000),
  q("DOGE", "Dogecoin", "dogecoin", 6, 0.05717, 1.1, -2.4, -8.8, 8_400_000_000, 980_000_000),
  q("ADA", "Cardano", "cardano", 7, 0.4211, -0.2, -3.3, -7.9, 14_800_000_000, 620_000_000),
  q("LINK", "Chainlink", "chainlink", 8, 12.84, 0.9, -1.2, -5.4, 8_200_000_000, 410_000_000),
  q("AVAX", "Avalanche", "avalanche", 9, 11.62, -0.6, -4.8, -10.2, 4_900_000_000, 380_000_000),
  q("NEAR", "NEAR Protocol", "near-protocol", 10, 1.48, 2.3, 6.4, -2.1, 1_800_000_000, 190_000_000),
  q("TAO", "Bittensor", "bittensor", 11, 312.4, 1.8, 9.7, 14.2, 2_600_000_000, 210_000_000),
  q("RENDER", "Render", "render", 12, 2.96, 3.1, 12.8, 18.6, 1_540_000_000, 240_000_000),
  q("FET", "Artificial Superintelligence Alliance", "artificial-superintelligence-alliance", 13, 0.312, 1.4, 8.2, 9.8, 820_000_000, 150_000_000),
  q("VIRTUAL", "Virtuals Protocol", "virtuals-protocol", 14, 0.84, 4.2, 18.5, 26.3, 550_000_000, 130_000_000),
  q("ARB", "Arbitrum", "arbitrum", 15, 0.118, -1.2, -5.9, -12.4, 640_000_000, 110_000_000),
];

export const FIXTURE_QUOTES: Quote[] = FIXTURE_LISTINGS;

export const FIXTURE_TRENDING: TrendingCoin[] = [
  { symbol: "VIRTUAL", name: "Virtuals Protocol", slug: "virtuals-protocol" },
  { symbol: "TAO", name: "Bittensor", slug: "bittensor" },
  { symbol: "RENDER", name: "Render", slug: "render" },
  { symbol: "FET", name: "Artificial Superintelligence Alliance", slug: "artificial-superintelligence-alliance" },
  { symbol: "NEAR", name: "NEAR Protocol", slug: "near-protocol" },
];

export const FIXTURE_GLOBAL: GlobalMetrics = {
  totalMarketCap: 1_850_000_000_000,
  totalVolume24h: 68_500_000_000,
  btcDominance: 57.2,
  ethDominance: 12.8,
  activeCryptocurrencies: 10_412,
  lastUpdated: FIXTURE_TIMESTAMP,
};

export const FIXTURE_FEAR_GREED: FearGreed = {
  value: 24,
  classification: "Fear",
  timestamp: FIXTURE_TIMESTAMP,
};
