/**
 * MCP tool registration (SDK v2).
 *
 * Six read-only tools, all backed by the shared core logic in core.ts.
 * Every tool accepts `response_format`: "markdown" (default, readable)
 * or "json" (structuredContent + JSON text, per the MCP guide).
 */
import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import type { CmcClient } from "../cmc-client.js";
import {
  compareCoins,
  formatBrief,
  formatComparison,
  formatMovers,
  formatOverview,
  formatQuotes,
  formatTrending,
  getQuote,
  marketBrief,
  marketOverview,
  topMovers,
  trendingNow,
} from "./core.js";

const FormatSchema = z.enum(["markdown", "json"]).default("markdown").describe("'markdown' for readable text, 'json' for structured data");

const READONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true } as const;

type JsonResult = { content: { type: "text"; text: string }[]; structuredContent: unknown };

function result(text: string, format: string, data: unknown): JsonResult | { content: { type: "text"; text: string }[] } {
  if (format === "json") {
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }], structuredContent: data };
  }
  return { content: [{ type: "text", text }] };
}

export function registerCmcTools(server: McpServer, client: CmcClient): void {
  server.registerTool(
    "cmc_get_quote",
    {
      title: "Get Quote",
      description: `Get the live price, 1h/24h/7d percent changes, market cap and 24h volume for one or more coins by symbol (e.g. BTC, ETH, SOL). Uses CMC endpoint /v1/cryptocurrency/quotes/latest.`,
      inputSchema: z.strictObject({
        symbols: z
          .array(z.string().min(1).max(10))
          .min(1)
          .max(10)
          .describe("Coin symbols, e.g. [\"BTC\", \"ETH\"]"),
        response_format: FormatSchema,
      }),
      annotations: READONLY,
    },
    async ({ symbols, response_format }, ctx) => {
      const quotes = await getQuote(client, symbols, ctx.mcpReq.signal);
      return result(formatQuotes(quotes), response_format, { quotes });
    },
  );

  server.registerTool(
    "cmc_compare_coins",
    {
      title: "Compare Coins",
      description: `Compare 2–5 coins side by side: price, 1h/24h/7d changes and market cap, ranked by 24h change. Uses CMC endpoint /v1/cryptocurrency/quotes/latest (one batched call). Use this instead of cmc_get_quote when the question is "which is stronger?".`,
      inputSchema: z.strictObject({
        symbols: z
          .array(z.string().min(1).max(10))
          .min(2)
          .max(5)
          .describe("2–5 coin symbols, e.g. [\"BTC\", \"ETH\", \"SOL\"]"),
        response_format: FormatSchema,
      }),
      annotations: READONLY,
    },
    async ({ symbols, response_format }, ctx) => {
      const rows = await compareCoins(client, symbols, ctx.mcpReq.signal);
      return result(formatComparison(rows), response_format, { comparison: rows });
    },
  );

  server.registerTool(
    "cmc_top_movers",
    {
      title: "Top Movers",
      description: `Top gainers and losers over the last 24h, with an optional minimum market-cap filter. Uses CMC endpoint /v1/cryptocurrency/listings/latest.`,
      inputSchema: z.strictObject({
        limit: z.number().int().min(1).max(10).default(5).describe("How many gainers and losers to return (each)"),
        min_market_cap: z
          .number()
          .int()
          .min(0)
          .optional()
          .describe("Minimum market cap in USD to include a coin (e.g. 100000000 for $100M)"),
        response_format: FormatSchema,
      }),
      annotations: READONLY,
    },
    async ({ limit, min_market_cap, response_format }, ctx) => {
      const movers = await topMovers(client, { limit, minMarketCap: min_market_cap }, ctx.mcpReq.signal);
      return result(formatMovers(movers), response_format, movers);
    },
  );

  server.registerTool(
    "cmc_trending_now",
    {
      title: "Trending Now",
      description: `Coins trending on CoinMarketCap right now. Uses CMC endpoint /v1/cryptocurrency/trending/latest.`,
      inputSchema: z.strictObject({
        response_format: FormatSchema,
      }),
      annotations: READONLY,
    },
    async ({ response_format }, ctx) => {
      const coins = await trendingNow(client, ctx.mcpReq.signal);
      return result(formatTrending(coins), response_format, { trending: coins });
    },
  );

  server.registerTool(
    "cmc_market_overview",
    {
      title: "Market Overview",
      description: `Whole-market snapshot: total market cap, 24h volume, BTC/ETH dominance, active cryptocurrencies, and the Fear & Greed index. Uses CMC endpoints /v1/global-metrics/quotes/latest and /v1/fear-and-greed/latest.`,
      inputSchema: z.strictObject({
        response_format: FormatSchema,
      }),
      annotations: READONLY,
    },
    async ({ response_format }, ctx) => {
      const overview = await marketOverview(client, ctx.mcpReq.signal);
      return result(formatOverview(overview), response_format, overview);
    },
  );

  server.registerTool(
    "cmc_market_brief",
    {
      title: "Market Brief",
      description: `One composed call that returns a complete market snapshot: overview (cap, dominance, fear & greed) + top 5 gainers/losers + trending coins. Use this for "how is the market doing?" — one call instead of three, saving API credits.`,
      inputSchema: z.strictObject({
        response_format: FormatSchema,
      }),
      annotations: READONLY,
    },
    async ({ response_format }, ctx) => {
      const brief = await marketBrief(client, ctx.mcpReq.signal);
      return result(formatBrief(brief), response_format, brief);
    },
  );
}
