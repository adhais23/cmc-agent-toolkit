/**
 * Self-check: starts the built server over stdio, calls all six tools
 * as a client would, and exits non-zero on any failure.
 * Run: npm run smoke
 */
import { strict as assert } from "node:assert";
import { Client } from "@modelcontextprotocol/client";
import { getDefaultEnvironment, StdioClientTransport } from "@modelcontextprotocol/client/stdio";

const client = new Client({ name: "smoke-test", version: "1.0.0" });
await client.connect(
  new StdioClientTransport({
    command: "node",
    args: ["dist/src/index.js"],
    env: { ...getDefaultEnvironment(), CMC_USE_MOCK: "true" },
  }),
);

const { tools } = await client.listTools();
assert.deepEqual(
  tools.map((tool) => tool.name).sort(),
  [
    "cmc_compare_coins",
    "cmc_get_quote",
    "cmc_market_brief",
    "cmc_market_overview",
    "cmc_top_movers",
    "cmc_trending_now",
  ],
);
console.error(`tools listed: ${tools.map((t) => t.name).join(", ")}`);

async function callOk(name: string, args: Record<string, unknown>): Promise<unknown> {
  const result = await client.callTool({ name, arguments: args });
  assert.ok(!result.isError, `${name} failed: ${JSON.stringify(result.content)}`);
  console.error(`ok: ${name}`);
  return result.structuredContent;
}

await callOk("cmc_get_quote", { symbols: ["BTC", "ETH"], response_format: "json" });
const comparison = await callOk("cmc_compare_coins", { symbols: ["BTC", "ETH", "SOL"], response_format: "json" });
assert.ok(Array.isArray((comparison as { comparison: unknown[] }).comparison), "compare should return a comparison array");
await callOk("cmc_top_movers", { limit: 5, response_format: "json" });
await callOk("cmc_trending_now", { response_format: "json" });
await callOk("cmc_market_overview", { response_format: "json" });
await callOk("cmc_market_brief", { response_format: "json" });

// Markdown (default) mode still works.
const md = await client.callTool({ name: "cmc_get_quote", arguments: { symbols: ["BTC"] } });
assert.ok(!md.isError, "markdown quote failed");
assert.match(JSON.stringify(md.content), /Bitcoin/);

// Invalid arguments must come back as a tool error the model can read.
const invalid = await client.callTool({
  name: "cmc_compare_coins",
  arguments: { symbols: ["BTC"] },
});
assert.equal(invalid.isError, true, "comparing one coin should be rejected");

await client.close();
console.error("Smoke test passed");
