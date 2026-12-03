# API evidence — endpoints used + example calls

> Status: **MOCK** — no live API key yet, so the responses below are
> the fixture responses the server currently returns. Once
> `CMC_API_KEY` is set, paste one real request/response pair per
> endpoint here (same shape, live values).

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

- (To be filled with live experience:) rate limits, fields that are
  missing from the free tier, and anything the API could not answer.
