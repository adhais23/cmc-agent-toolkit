# API evidence — endpoints used + example calls

> Status: **LIVE** — verified with real API calls on 2026-12-04 06:35 WIB
> (timestamp `2026-12-03T23:35:11Z`). Key works; each call below cost
> 1 credit. The mock fixture is still the fallback when no key is set.

## Endpoints

| Need | Endpoint | Used by |
| --- | --- | --- |
| Prices for specific coins | `GET /v1/cryptocurrency/quotes/latest?symbol=BTC,ETH&convert=USD` | `cmc_get_quote`, `cmc_compare_coins` |
| Top listings, sorted | `GET /v1/cryptocurrency/listings/latest?limit=100&sort=percent_change_24h&sort_dir=desc&convert=USD` | `cmc_top_movers` |
| Trending coins | `GET /v1/cryptocurrency/trending/latest` | `cmc_trending_now` |
| Global market metrics | `GET /v1/global-metrics/quotes/latest?convert=USD` | `cmc_market_overview`, `cmc_market_brief` |
| Fear & Greed index | `GET /v1/fear-and-greed/latest` | `cmc_market_overview`, `cmc_market_brief` |

Auth: header `X-CMC_PRO_API_KEY: <key>` (never committed; env only).
Base URL: `https://pro-api.coinmarketcap.com`.

## Example — quotes/latest (LIVE response, 2026-12-04 06:35 WIB)

Request:

```
GET /v1/cryptocurrency/quotes/latest?symbol=BTC,ETH,SOL,BNB&convert=USD
X-CMC_PRO_API_KEY: <redacted>
```

Response (`status.error_code` 0, `credit_count` 1, timestamp
`2026-12-03T23:35:11.056Z`):

| Coin | Price (USD) | 24h | 7d | Market cap (USD) | Rank |
| --- | --- | --- | --- | --- | --- |
| BTC | 52,932.00 | -10.16% | -12.31% | 1,064,987,868,469 | 1 |
| ETH | 1,618.97 | -1.58% | -3.83% | 197,958,334,144 | 2 |
| SOL | 68.85 | -2.45% | -2.82% | 40,823,487,714 | 7 |
| BNB | 518.73 | -7.13% | -6.12% | 68,218,194,306 | 5 |

Trimmed live excerpt (BTC):

```json
{
  "id": 1,
  "name": "Bitcoin",
  "symbol": "BTC",
  "cmc_rank": 1,
  "quote": {
    "USD": {
      "price": 52932.0,
      "volume_24h": 136219931608.68,
      "percent_change_1h": -2.15,
      "percent_change_24h": -10.16,
      "percent_change_7d": -12.31,
      "market_cap": 1064987868469,
      "market_cap_dominance": 56.4,
      "last_updated": "2026-12-03T23:34:02.000Z"
    }
  }
}
```

## Example — global-metrics/quotes/latest (LIVE response, 2026-12-04 06:35 WIB)

Request:

```
GET /v1/global-metrics/quotes/latest?convert=USD
X-CMC_PRO_API_KEY: <redacted>
```

Response (`status.error_code` 0, `credit_count` 1):

- Total market cap: $1,889,019,294,527
- Total volume 24h: $228,873,560,020
- BTC dominance: 56.26%, ETH dominance: 10.47%
- Active cryptocurrencies: 7,766

## Example — quotes/latest (fixture response, mock mode)

Request:

```
GET /v1/cryptocurrency/quotes/latest?symbol=BTC,ETH&convert=USD
X-CMC_PRO_API_KEY: <redacted>
```

Response (shape; values are the frozen fixture):

```json
{
  "BTC": {
    "symbol": "BTC",
    "name": "Bitcoin",
    "quote": {
      "USD": {
        "price": 52380.12,
        "percent_change_1h": -0.4,
        "percent_change_24h": -3.1,
        "percent_change_7d": -8.4,
        "market_cap": 1040000000000,
        "volume_24h": 28400000000
      }
    }
  }
}
```

## What the API made possible

- One batched `quotes/latest` call serves both the quote tool and
  the multi-coin comparison — no per-coin requests.
- `listings/latest` sorted by `percent_change_24h` gives gainers and
  losers from a single call (ascending/descending handled client-side
  from one 100-item fetch).
- Fear & Greed and global metrics are separate tiny endpoints, so the
  market overview stays cheap.

## Where the API got in the way

- Live experience so far (2026-12-04): nothing blocked. Both calls
  returned `error_code` 0 on the first try and cost 1 credit each.
- One shape gotcha: in `global-metrics/quotes/latest`, `btc_dominance`
  and `eth_dominance` live at the `data` level, not under
  `data.quote.USD` — the client reads them from `data`.
- No rate-limit hit yet (Startup-tier allows 600 req/min); the client
  still caches for 60 seconds to stay well under it.
