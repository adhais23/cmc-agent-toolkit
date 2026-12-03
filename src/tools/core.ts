/**
 * Core tool logic — pure functions over a CmcClient.
 *
 * The MCP server (tools/index.ts) and the AgentTools toolkit
 * (toolkit.ts) both call these, so a tool behaves identically no
 * matter which surface invokes it. Nothing here knows about MCP
 * or AgentTools — only about market data.
 */
import type { CmcClient, FearGreed, GlobalMetrics, Listing, Quote, TrendingCoin } from "../cmc-client.js";

export interface ComparisonRow {
  symbol: string;
  name: string;
  price: number;
  change1h: number;
  change24h: number;
  change7d: number;
  marketCap: number;
}

export interface Movers {
  gainers: Listing[];
  losers: Listing[];
}

export interface MarketOverview {
  totalMarketCap: number;
  totalVolume24h: number;
  btcDominance: number;
  ethDominance: number;
  activeCryptocurrencies: number;
  fearGreed: FearGreed;
}

export interface MarketBrief {
  overview: MarketOverview;
  gainers: Listing[];
  losers: Listing[];
  trending: TrendingCoin[];
}

const fmtUsd = (n: number): string =>
  n >= 1_000_000_000
    ? `$${(n / 1_000_000_000).toFixed(2)}B`
    : n >= 1_000_000
      ? `$${(n / 1_000_000).toFixed(2)}M`
      : `$${n.toFixed(2)}`;

const fmtPrice = (n: number): string =>
  n >= 1000
    ? `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`
    : n >= 1
      ? `$${n.toFixed(2)}`
      : `$${n.toFixed(4)}`;

const fmtPct = (n: number): string => `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`;

function quoteLines(q: Quote): string {
  return [
    `## ${q.name} (${q.symbol})`,
    `- Price: ${fmtPrice(q.price)}`,
    `- 1h: ${fmtPct(q.percentChange1h)} | 24h: ${fmtPct(q.percentChange24h)} | 7d: ${fmtPct(q.percentChange7d)}`,
    `- Market cap: ${fmtUsd(q.marketCap)} | 24h volume: ${fmtUsd(q.volume24h)}`,
  ].join("\n");
}

/** cmc_get_quote — price, % changes, market cap, volume for 1+ symbols. */
export async function getQuote(client: CmcClient, symbols: string[], signal?: AbortSignal): Promise<Quote[]> {
  return client.getQuotes(symbols, signal);
}

export function formatQuotes(quotes: Quote[]): string {
  return quotes.map(quoteLines).join("\n\n");
}

/** cmc_compare_coins — side-by-side comparison of 2–5 assets. */
export async function compareCoins(client: CmcClient, symbols: string[], signal?: AbortSignal): Promise<ComparisonRow[]> {
  if (symbols.length < 2) throw new Error("compare_coins needs at least 2 symbols.");
  if (symbols.length > 5) throw new Error("compare_coins takes at most 5 symbols.");
  const quotes = await client.getQuotes(symbols, signal);
  return quotes.map((q) => ({
    symbol: q.symbol,
    name: q.name,
    price: q.price,
    change1h: q.percentChange1h,
    change24h: q.percentChange24h,
    change7d: q.percentChange7d,
    marketCap: q.marketCap,
  }));
}

export function formatComparison(rows: ComparisonRow[]): string {
  const sorted = [...rows].sort((a, b) => b.change24h - a.change24h);
  const lines = ["# Coin comparison (24h change)", ""];
  for (const r of sorted) {
    lines.push(
      `- **${r.symbol}** (${r.name}): ${fmtPrice(r.price)} — 1h ${fmtPct(r.change1h)}, 24h ${fmtPct(r.change24h)}, 7d ${fmtPct(r.change7d)}, mcap ${fmtUsd(r.marketCap)}`,
    );
  }
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];
  lines.push("", `Strongest 24h: ${best.symbol} (${fmtPct(best.change24h)}). Weakest: ${worst.symbol} (${fmtPct(worst.change24h)}).`);
  return lines.join("\n");
}

/** cmc_top_movers — top gainers & losers over 24h, with filters. */
export async function topMovers(
  client: CmcClient,
  opts: { limit: number; minMarketCap?: number },
  signal?: AbortSignal,
): Promise<Movers> {
  const listings = await client.getListings(100, "percent_change_24h", "desc", signal);
  const filtered = listings.filter((l) => l.marketCap >= (opts.minMarketCap ?? 0));
  const gainers = [...filtered]
    .sort((a, b) => b.percentChange24h - a.percentChange24h)
    .slice(0, opts.limit);
  const losers = [...filtered]
    .sort((a, b) => a.percentChange24h - b.percentChange24h)
    .slice(0, opts.limit);
  return { gainers, losers };
}

export function formatMovers(movers: Movers): string {
  const lines = ["# Top movers (24h)", "", "## Gainers"];
  for (const g of movers.gainers) {
    lines.push(`- **${g.symbol}** (${g.name}): ${fmtPrice(g.price)} ${fmtPct(g.percentChange24h)} — mcap ${fmtUsd(g.marketCap)}`);
  }
  lines.push("", "## Losers");
  for (const l of movers.losers) {
    lines.push(`- **${l.symbol}** (${l.name}): ${fmtPrice(l.price)} ${fmtPct(l.percentChange24h)} — mcap ${fmtUsd(l.marketCap)}`);
  }
  return lines.join("\n");
}

/** cmc_trending_now — coins trending on CoinMarketCap right now. */
export async function trendingNow(client: CmcClient, signal?: AbortSignal): Promise<TrendingCoin[]> {
  return client.getTrending(signal);
}

export function formatTrending(coins: TrendingCoin[]): string {
  const lines = ["# Trending on CoinMarketCap", ""];
  coins.forEach((c, i) => lines.push(`${i + 1}. **${c.symbol}** — ${c.name}`));
  return lines.join("\n");
}

/** cmc_market_overview — total cap, dominance, fear & greed. */
export async function marketOverview(client: CmcClient, signal?: AbortSignal): Promise<MarketOverview> {
  const [metrics, fearGreed] = await Promise.all([
    client.getGlobalMetrics(signal),
    client.getFearGreed(signal),
  ]);
  return {
    totalMarketCap: metrics.totalMarketCap,
    totalVolume24h: metrics.totalVolume24h,
    btcDominance: metrics.btcDominance,
    ethDominance: metrics.ethDominance,
    activeCryptocurrencies: metrics.activeCryptocurrencies,
    fearGreed,
  };
}

export function formatOverview(o: MarketOverview): string {
  return [
    "# Market overview",
    `- Total market cap: ${fmtUsd(o.totalMarketCap)}`,
    `- 24h volume: ${fmtUsd(o.totalVolume24h)}`,
    `- BTC dominance: ${o.btcDominance.toFixed(1)}% | ETH dominance: ${o.ethDominance.toFixed(1)}%`,
    `- Active cryptocurrencies: ${o.activeCryptocurrencies.toLocaleString("en-US")}`,
    `- Fear & Greed: ${o.fearGreed.value} (${o.fearGreed.classification})`,
  ].join("\n");
}

/**
 * cmc_market_brief — ONE composed call: overview + top movers + trending.
 * This is the differentiator vs a 1:1 endpoint wrapper: one tool call
 * returns a complete market snapshot, saving the agent (and API credits)
 * several round trips.
 */
export async function marketBrief(client: CmcClient, signal?: AbortSignal): Promise<MarketBrief> {
  const [overview, movers, trending] = await Promise.all([
    marketOverview(client, signal),
    topMovers(client, { limit: 5 }, signal),
    trendingNow(client, signal),
  ]);
  return { overview, gainers: movers.gainers, losers: movers.losers, trending };
}

export function formatBrief(b: MarketBrief): string {
  return [formatOverview(b.overview), "", formatMovers({ gainers: b.gainers, losers: b.losers }), "", formatTrending(b.trending)].join("\n");
}

/** Shared helpers for the tool surfaces. */
export function asGlobalMetrics(o: MarketOverview): GlobalMetrics {
  return {
    totalMarketCap: o.totalMarketCap,
    totalVolume24h: o.totalVolume24h,
    btcDominance: o.btcDominance,
    ethDominance: o.ethDominance,
    activeCryptocurrencies: o.activeCryptocurrencies,
    lastUpdated: "",
  };
}
