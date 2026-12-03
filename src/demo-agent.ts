/**
 * Demo agent (CLI) — answers real market questions with CMC tools.
 *
 * Tools-only mode (default, no LLM key needed): calls the tools through
 * the AgentTools SDK and prints the tool calls + an answer built from
 * the results. This proves the agent loop works end to end on the
 * same tools the MCP server exposes.
 *
 * Run:  npm run demo [-- --question 1|2|3] [--mock]
 *   --question N  run only question N (default: all three)
 *   --mock        force fixture data even when CMC_API_KEY is set
 */
import { Client, registerToolkit } from "@adhais23/agenttools";
import { toProviderTools } from "@adhais23/agenttools/providers";
import { describeMode, loadConfig } from "./config.js";
import { createCmcClient } from "./cmc-client.js";
import { createCmcToolkit } from "./toolkit.js";
import {
  formatBrief,
  formatComparison,
  formatMovers,
  type MarketBrief,
  type ComparisonRow,
  type Movers,
} from "./tools/core.js";

const QUESTIONS = [
  "What are the top 5 gainers in the last 24 hours?",
  "Compare BTC vs ETH vs SOL — which is strongest this week?",
  "How is the crypto market doing right now?",
] as const;

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const questionArg = argv.find((a) => a.startsWith("--question="));
  const questionIndex = questionArg ? Number(questionArg.split("=")[1]) : 0;
  const forceMock = argv.includes("--mock");

  const config = loadConfig();
  if (forceMock) config.useMock = true;
  const client = createCmcClient(config);
  const toolkit = createCmcToolkit(client);
  registerToolkit(toolkit);

  const sdk = new Client({ apiKey: process.env.AGENT_TOOLS_API_KEY });
  const session = sdk.session("demo-user");
  const tools = await session.tools({ toolkit: "cmc" });
  console.log(`CMC Agent Toolkit demo [${describeMode(config)}]`);
  console.log(`Tools available: ${tools.map((t) => t.slug).join(", ")}`);

  const { execute } = toProviderTools(tools, "openai-agents");
  const picked = questionIndex >= 1 && questionIndex <= QUESTIONS.length ? [questionIndex - 1] : [0, 1, 2];

  for (const i of picked) {
    console.log(`\nQuestion ${i + 1}: ${QUESTIONS[i]}`);
    if (i === 0) {
      console.log('Tool call: cmc_top_movers({ limit: 5 })');
      const movers = (await execute("cmc_top_movers", { limit: 5 })) as Movers;
      console.log(formatMovers(movers));
    } else if (i === 1) {
      console.log('Tool call: cmc_compare_coins({ symbols: ["BTC", "ETH", "SOL"] })');
      const rows = (await execute("cmc_compare_coins", { symbols: ["BTC", "ETH", "SOL"] })) as ComparisonRow[];
      console.log(formatComparison(rows));
    } else {
      console.log("Tool call: cmc_market_brief({})");
      const brief = (await execute("cmc_market_brief", {})) as MarketBrief;
      console.log(formatBrief(brief));
    }
  }
}

await main();
