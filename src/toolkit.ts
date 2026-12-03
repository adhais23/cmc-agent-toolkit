/**
 * AgentTools toolkit "cmc" — the same six tools as the MCP server,
 * exposed as an AgentTools toolkit so the demo agent (and any
 * AgentTools-based agent) can use them through the SDK.
 *
 * Built with defineTool from @adhais23/agenttools. Executors call the
 * shared core logic in tools/core.ts — no duplicated market logic.
 */
import { defineTool } from "@adhais23/agenttools";
import type { JsonSchemaProperty, Toolkit } from "@adhais23/agenttools";
import type { CmcClient } from "./cmc-client.js";
import {
  compareCoins,
  getQuote,
  marketBrief,
  marketOverview,
  topMovers,
  trendingNow,
} from "./tools/core.js";

const formatParam: JsonSchemaProperty = {
  type: "string",
  enum: ["markdown", "json"],
  description: "'markdown' for readable text, 'json' for structured data",
};

export function createCmcToolkit(client: CmcClient): Toolkit {
  const getQuoteTool = defineTool({
    slug: "cmc_get_quote",
    name: "Get Quote",
    description: "Get the live price, 1h/24h/7d changes, market cap and 24h volume for one or more coins by symbol.",
    toolkit: "cmc",
    parameters: {
      type: "object",
      properties: {
        symbols: { type: "array", items: { type: "string" }, description: "Coin symbols, e.g. [\"BTC\", \"ETH\"]" },
        response_format: formatParam,
      },
      required: ["symbols"],
      additionalProperties: false,
    },
    async execute(args) {
      return getQuote(client, args.symbols as string[]);
    },
  });

  const compareTool = defineTool({
    slug: "cmc_compare_coins",
    name: "Compare Coins",
    description: "Compare 2–5 coins side by side: price, 1h/24h/7d changes and market cap, ranked by 24h change.",
    toolkit: "cmc",
    parameters: {
      type: "object",
      properties: {
        symbols: { type: "array", items: { type: "string" }, description: "2–5 coin symbols, e.g. [\"BTC\", \"ETH\", \"SOL\"]" },
        response_format: formatParam,
      },
      required: ["symbols"],
      additionalProperties: false,
    },
    async execute(args) {
      return compareCoins(client, args.symbols as string[]);
    },
  });

  const moversTool = defineTool({
    slug: "cmc_top_movers",
    name: "Top Movers",
    description: "Top gainers and losers over the last 24h, with an optional minimum market-cap filter.",
    toolkit: "cmc",
    parameters: {
      type: "object",
      properties: {
        limit: { type: "number", description: "How many gainers and losers to return (each)" },
        min_market_cap: { type: "number", description: "Minimum market cap in USD (e.g. 100000000 for $100M)" },
        response_format: formatParam,
      },
      required: [],
      additionalProperties: false,
    },
    async execute(args) {
      return topMovers(client, {
        limit: typeof args.limit === "number" ? args.limit : 5,
        minMarketCap: typeof args.min_market_cap === "number" ? args.min_market_cap : undefined,
      });
    },
  });

  const trendingTool = defineTool({
    slug: "cmc_trending_now",
    name: "Trending Now",
    description: "Coins trending on CoinMarketCap right now.",
    toolkit: "cmc",
    parameters: {
      type: "object",
      properties: { response_format: formatParam },
      required: [],
      additionalProperties: false,
    },
    async execute() {
      return trendingNow(client);
    },
  });

  const overviewTool = defineTool({
    slug: "cmc_market_overview",
    name: "Market Overview",
    description: "Whole-market snapshot: total market cap, 24h volume, BTC/ETH dominance, active coins, Fear & Greed.",
    toolkit: "cmc",
    parameters: {
      type: "object",
      properties: { response_format: formatParam },
      required: [],
      additionalProperties: false,
    },
    async execute() {
      return marketOverview(client);
    },
  });

  const briefTool = defineTool({
    slug: "cmc_market_brief",
    name: "Market Brief",
    description: "One composed call: market overview + top 5 gainers/losers + trending coins.",
    toolkit: "cmc",
    parameters: {
      type: "object",
      properties: { response_format: formatParam },
      required: [],
      additionalProperties: false,
    },
    async execute() {
      return marketBrief(client);
    },
  });

  return {
    name: "cmc",
    description: "Live crypto market data from CoinMarketCap (quotes, movers, trending, overview, brief).",
    version: "0.1.0",
    tools: [getQuoteTool, compareTool, moversTool, trendingTool, overviewTool, briefTool],
  };
}
