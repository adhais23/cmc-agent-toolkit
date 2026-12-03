# Sample questions (demo)

Run with `npm run demo` (or `npm run demo -- --question N` for one).

## 1. Top movers

> "What are the top 5 gainers in the last 24 hours?"

Tool: `cmc_top_movers({ limit: 5 })` — endpoint
`/v1/cryptocurrency/listings/latest`.

Expected: a gainers list (VIRTUAL, RENDER, TAO, FET, NEAR in mock
mode) and a losers list, each with price, 24h % and market cap.

## 2. Compare coins

> "Compare BTC vs ETH vs SOL — which is strongest this week?"

Tool: `cmc_compare_coins({ symbols: ["BTC", "ETH", "SOL"] })` —
endpoint `/v1/cryptocurrency/quotes/latest` (one batched call).

Expected: side-by-side prices + 1h/24h/7d changes, ranked by 24h
change, with a "strongest / weakest" line at the end.

## 3. Market brief

> "How is the crypto market doing right now?"

Tool: `cmc_market_brief({})` — composed: global metrics + fear &
greed + top movers + trending in one call.

Expected: total market cap, BTC/ETH dominance, Fear & Greed value,
top gainers/losers and trending coins — a complete snapshot.

## 4. (Try it yourself) Quote

> "What is the price of BNB and XRP right now?"

Tool: `cmc_get_quote({ symbols: ["BNB", "XRP"] })`.

## 5. (Try it yourself) Trending

> "What is trending on CoinMarketCap?"

Tool: `cmc_trending_now({})`.
