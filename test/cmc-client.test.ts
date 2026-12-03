/**
 * Tests for the CMC client — mock-backed, no network, no API key.
 * Run: npm test
 */
import { strict as assert } from "node:assert";
import { describe, test } from "node:test";
import { CmcApiError, LiveCmcClient, MockCmcClient } from "../src/cmc-client.js";

describe("MockCmcClient", () => {
  const client = new MockCmcClient();

  test("mode is mock", () => {
    assert.equal(client.mode, "mock");
  });

  test("getQuotes returns the requested coins", async () => {
    const quotes = await client.getQuotes(["BTC", "ETH"]);
    assert.equal(quotes.length, 2);
    assert.equal(quotes[0].symbol, "BTC");
    assert.ok(quotes[0].price > 0);
    assert.equal(quotes[1].symbol, "ETH");
  });

  test("getQuotes rejects unknown symbols with a helpful message", async () => {
    await assert.rejects(() => client.getQuotes(["NOTACOIN"]), /Unknown symbol/);
  });

  test("getListings sorts by 24h change desc and respects limit", async () => {
    const listings = await client.getListings(3, "percent_change_24h", "desc");
    assert.equal(listings.length, 3);
    assert.ok(listings[0].percentChange24h >= listings[1].percentChange24h);
    assert.ok(listings[1].percentChange24h >= listings[2].percentChange24h);
  });

  test("getTrending returns the fixture trending coins", async () => {
    const trending = await client.getTrending();
    assert.equal(trending.length, 5);
    assert.equal(trending[0].symbol, "VIRTUAL");
  });

  test("getGlobalMetrics returns dominance figures", async () => {
    const metrics = await client.getGlobalMetrics();
    assert.ok(metrics.btcDominance > 50);
    assert.ok(metrics.totalMarketCap > 0);
    assert.ok(metrics.activeCryptocurrencies > 0);
  });

  test("getFearGreed returns a classified value", async () => {
    const fg = await client.getFearGreed();
    assert.equal(fg.value, 24);
    assert.equal(fg.classification, "Fear");
  });
});

describe("LiveCmcClient (fetch stubbed)", () => {
  const originalFetch = globalThis.fetch;

  test("maps a quotes/latest payload to Quote objects", async () => {
    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      return new Response(
        JSON.stringify({
          data: {
            BTC: {
              symbol: "BTC",
              name: "Bitcoin",
              quote: {
                USD: {
                  price: 52000,
                  percent_change_1h: -0.5,
                  percent_change_24h: -3.0,
                  percent_change_7d: -8.0,
                  market_cap: 1_020_000_000_000,
                  volume_24h: 25_000_000_000,
                  last_updated: "2026-12-04T00:00:00.000Z",
                },
              },
            },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as typeof fetch;

    try {
      const client = new LiveCmcClient("test-key", "https://example.invalid", 60_000);
      const [quote] = await client.getQuotes(["BTC"]);
      assert.equal(quote.symbol, "BTC");
      assert.equal(quote.price, 52000);
      assert.equal(quote.percentChange24h, -3.0);
      // Second identical call is served from the 60s cache — no second fetch.
      await client.getQuotes(["BTC"]);
      assert.equal(calls, 1);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  test("401 maps to an actionable invalid-key error", async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ status: { error_message: "Invalid key" } }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      })) as typeof fetch;
    try {
      const client = new LiveCmcClient("bad-key", "https://example.invalid", 60_000);
      await assert.rejects(() => client.getQuotes(["BTC"]), (err: unknown) => {
        assert.ok(err instanceof CmcApiError);
        assert.equal((err as CmcApiError).status, 401);
        assert.match((err as Error).message, /API key/);
        return true;
      });
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
