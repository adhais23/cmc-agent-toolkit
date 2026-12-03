/**
 * Tests for the shared tool logic — mock-backed, no network, no API key.
 * Run: npm test
 */
import { strict as assert } from "node:assert";
import { describe, test } from "node:test";
import { MockCmcClient } from "../src/cmc-client.js";
import {
  compareCoins,
  formatComparison,
  formatMovers,
  getQuote,
  marketBrief,
  marketOverview,
  topMovers,
  trendingNow,
} from "../src/tools/core.js";

const client = new MockCmcClient();

describe("quote + compare tools", () => {
  test("getQuote returns quotes for the requested symbols", async () => {
    const quotes = await getQuote(client, ["BTC", "SOL"]);
    assert.equal(quotes.length, 2);
    assert.deepEqual(
      quotes.map((q) => q.symbol),
      ["BTC", "SOL"],
    );
  });

  test("compareCoins ranks by 24h change and rejects < 2 symbols", async () => {
    const rows = await compareCoins(client, ["BTC", "ETH", "SOL"]);
    assert.equal(rows.length, 3);
    const formatted = formatComparison(rows);
    assert.match(formatted, /Strongest 24h/);
    await assert.rejects(() => compareCoins(client, ["BTC"]), /at least 2/);
  });
});

describe("movers + trending tools", () => {
  test("topMovers returns gainers desc and losers asc, respecting limit", async () => {
    const movers = await topMovers(client, { limit: 3 });
    assert.equal(movers.gainers.length, 3);
    assert.equal(movers.losers.length, 3);
    assert.ok(movers.gainers[0].percentChange24h >= movers.gainers[2].percentChange24h);
    assert.ok(movers.losers[0].percentChange24h <= movers.losers[2].percentChange24h);
    assert.match(formatMovers(movers), /Gainers/);
    assert.match(formatMovers(movers), /Losers/);
  });

  test("topMovers minMarketCap filter excludes small caps", async () => {
    const movers = await topMovers(client, { limit: 10, minMarketCap: 1_000_000_000 });
    const all = [...movers.gainers, ...movers.losers];
    assert.ok(all.length > 0);
    assert.ok(all.every((l) => l.marketCap >= 1_000_000_000));
    // VIRTUAL ($550M) must be filtered out.
    assert.ok(!all.some((l) => l.symbol === "VIRTUAL"));
  });

  test("trendingNow returns the trending list", async () => {
    const trending = await trendingNow(client);
    assert.equal(trending.length, 5);
    assert.equal(trending[0].symbol, "VIRTUAL");
  });
});

describe("overview + brief tools", () => {
  test("marketOverview combines global metrics and fear & greed", async () => {
    const overview = await marketOverview(client);
    assert.equal(overview.btcDominance, 57.2);
    assert.equal(overview.fearGreed.value, 24);
    assert.equal(overview.fearGreed.classification, "Fear");
  });

  test("marketBrief composes overview + movers + trending in one call", async () => {
    const brief = await marketBrief(client);
    assert.equal(brief.gainers.length, 5);
    assert.equal(brief.losers.length, 5);
    assert.equal(brief.trending.length, 5);
    assert.ok(brief.overview.totalMarketCap > 0);
  });
});
