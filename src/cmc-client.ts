/**
 * CoinMarketCap client — one interface, two implementations.
 *
 * - LiveCmcClient: real CoinMarketCap Pro API v1 (needs CMC_API_KEY).
 * - MockCmcClient: frozen fixture data (see fixtures.ts) — the default
 *   until a key is supplied, so the MCP server, demo agent and tests
 *   all work with zero credentials.
 *
 * Live responses are cached in memory for 60 seconds (the plan's
 * credit-saving rule: one demo question = at most 2–3 API calls).
 */
import type { CmcConfig } from "./config.js";
import {
  FIXTURE_FEAR_GREED,
  FIXTURE_GLOBAL,
  FIXTURE_LISTINGS,
  FIXTURE_QUOTES,
  FIXTURE_TRENDING,
} from "./fixtures.js";

export interface Quote {
  symbol: string;
  name: string;
  price: number;
  percentChange1h: number;
  percentChange24h: number;
  percentChange7d: number;
  marketCap: number;
  volume24h: number;
  lastUpdated: string;
}

export interface Listing extends Quote {
  slug: string;
  rank: number;
}

export interface TrendingCoin {
  symbol: string;
  name: string;
  slug: string;
}

export interface GlobalMetrics {
  totalMarketCap: number;
  totalVolume24h: number;
  btcDominance: number;
  ethDominance: number;
  activeCryptocurrencies: number;
  lastUpdated: string;
}

export interface FearGreed {
  value: number;
  classification: string;
  timestamp: string;
}

export type ListingSort = "percent_change_24h" | "market_cap" | "volume_24h";
export type SortDir = "asc" | "desc";

export interface CmcClient {
  readonly mode: "live" | "mock";
  getQuotes(symbols: string[], signal?: AbortSignal): Promise<Quote[]>;
  getListings(
    limit: number,
    sort: ListingSort,
    sortDir: SortDir,
    signal?: AbortSignal,
  ): Promise<Listing[]>;
  getTrending(signal?: AbortSignal): Promise<TrendingCoin[]>;
  getGlobalMetrics(signal?: AbortSignal): Promise<GlobalMetrics>;
  getFearGreed(signal?: AbortSignal): Promise<FearGreed>;
}

/** Thrown for upstream failures; message always says how to recover. */
export class CmcApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "CmcApiError";
  }
}

function httpErrorMessage(status: number): string {
  switch (status) {
    case 400:
      return "CoinMarketCap rejected the request (HTTP 400). Check the symbols/parameters.";
    case 401:
      return "CoinMarketCap rejected the API key (HTTP 401). Check that CMC_API_KEY is valid.";
    case 402:
      return "CoinMarketCap plan limit reached (HTTP 402). This endpoint needs a higher tier than the key allows.";
    case 403:
      return "Permission denied (HTTP 403). This API key cannot access that endpoint.";
    case 429:
      return "CoinMarketCap rate limit exceeded (HTTP 429). Wait a minute before making more requests.";
    default:
      return `CoinMarketCap returned HTTP ${status}.`;
  }
}

/** Read a nested number defensively — the API sometimes nests under USD. */
function num(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function usdQuote(raw: Record<string, unknown>): Record<string, unknown> {
  const quote = raw.quote as Record<string, unknown> | undefined;
  const usd = (quote?.USD ?? quote ?? {}) as Record<string, unknown>;
  return usd;
}

function toQuote(raw: Record<string, unknown>): Quote {
  const usd = usdQuote(raw);
  return {
    symbol: String(raw.symbol ?? ""),
    name: String(raw.name ?? ""),
    price: num(usd.price),
    percentChange1h: num(usd.percent_change_1h),
    percentChange24h: num(usd.percent_change_24h),
    percentChange7d: num(usd.percent_change_7d),
    marketCap: num(usd.market_cap),
    volume24h: num(usd.volume_24h),
    lastUpdated: String(usd.last_updated ?? raw.last_updated ?? ""),
  };
}

function toListing(raw: Record<string, unknown>): Listing {
  return {
    ...toQuote(raw),
    slug: String(raw.slug ?? ""),
    rank: num(raw.cmc_rank),
  };
}

/** Live client — CoinMarketCap Pro API v1. Key from env only, never in code. */
export class LiveCmcClient implements CmcClient {
  readonly mode = "live" as const;
  private readonly cache = new Map<string, { at: number; data: unknown }>();

  constructor(
    private readonly apiKey: string,
    private readonly baseUrl: string,
    private readonly cacheTtlMs: number,
  ) {}

  private async request<T>(
    path: string,
    params: Record<string, string>,
    signal: AbortSignal,
  ): Promise<T> {
    const url = new URL(`${this.baseUrl}/v1/${path}`);
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }
    const cacheKey = url.toString();
    const hit = this.cache.get(cacheKey);
    if (hit && Date.now() - hit.at < this.cacheTtlMs) {
      return hit.data as T;
    }

    let response: Response;
    try {
      response = await fetch(url, {
        headers: {
          "X-CMC_PRO_API_KEY": this.apiKey,
          Accept: "application/json",
        },
        signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]),
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "TimeoutError") {
        throw new CmcApiError(0, "CoinMarketCap did not respond within 30 seconds. Try again.");
      }
      throw error;
    }
    if (!response.ok) throw new CmcApiError(response.status, httpErrorMessage(response.status));
    const body = (await response.json()) as { data?: unknown };
    this.cache.set(cacheKey, { at: Date.now(), data: body.data });
    return body.data as T;
  }

  async getQuotes(symbols: string[], signal: AbortSignal = new AbortController().signal): Promise<Quote[]> {
    const data = await this.request<Record<string, Record<string, unknown>>>(
      "cryptocurrency/quotes/latest",
      { symbol: symbols.map((s) => s.toUpperCase()).join(","), convert: "USD" },
      signal,
    );
    return symbols.map((symbol) => {
      const raw = data[symbol.toUpperCase()];
      if (!raw) throw new CmcApiError(404, `CoinMarketCap has no quote for symbol "${symbol}". Check the symbol.`);
      return toQuote(raw);
    });
  }

  async getListings(
    limit: number,
    sort: ListingSort,
    sortDir: SortDir,
    signal: AbortSignal = new AbortController().signal,
  ): Promise<Listing[]> {
    const data = await this.request<Record<string, unknown>[]>(
      "cryptocurrency/listings/latest",
      { limit: String(limit), sort, sort_dir: sortDir, convert: "USD" },
      signal,
    );
    return data.map(toListing);
  }

  async getTrending(signal: AbortSignal = new AbortController().signal): Promise<TrendingCoin[]> {
    const data = await this.request<Record<string, unknown>[]>(
      "cryptocurrency/trending/latest",
      {},
      signal,
    );
    return data.map((raw) => ({
      symbol: String(raw.symbol ?? ""),
      name: String(raw.name ?? ""),
      slug: String(raw.slug ?? ""),
    }));
  }

  async getGlobalMetrics(signal: AbortSignal = new AbortController().signal): Promise<GlobalMetrics> {
    const data = await this.request<Record<string, unknown>>(
      "global-metrics/quotes/latest",
      { convert: "USD" },
      signal,
    );
    const usd = usdQuote(data);
    return {
      totalMarketCap: num(usd.total_market_cap),
      totalVolume24h: num(usd.total_volume_24h),
      btcDominance: num(data.btc_dominance),
      ethDominance: num(data.eth_dominance),
      activeCryptocurrencies: num(data.active_cryptocurrencies),
      lastUpdated: String(usd.last_updated ?? ""),
    };
  }

  async getFearGreed(signal: AbortSignal = new AbortController().signal): Promise<FearGreed> {
    const data = await this.request<Record<string, unknown> | Record<string, unknown>[]>(
      "fear-and-greed/latest",
      {},
      signal,
    );
    const raw = Array.isArray(data) ? data[0] ?? {} : data;
    return {
      value: num(raw.value),
      classification: String(raw.value_classification ?? ""),
      timestamp: String(raw.timestamp ?? ""),
    };
  }
}

/** Mock client — frozen fixtures. Deterministic, no network, no key. */
export class MockCmcClient implements CmcClient {
  readonly mode = "mock" as const;

  async getQuotes(symbols: string[]): Promise<Quote[]> {
    const known = new Map(FIXTURE_QUOTES.map((q) => [q.symbol, q]));
    const missing = symbols.filter((s) => !known.has(s.toUpperCase()));
    if (missing.length > 0) {
      throw new Error(
        `Unknown symbol(s) in mock data: ${missing.join(", ")}. Mock covers: ${[...known.keys()].join(", ")}. ` +
          "Set CMC_API_KEY for live data on any symbol.",
      );
    }
    return symbols.map((s) => known.get(s.toUpperCase()) as Quote);
  }

  async getListings(limit: number, sort: ListingSort, sortDir: SortDir): Promise<Listing[]> {
    const sorted = [...FIXTURE_LISTINGS].sort((a, b) => {
      const key: Record<ListingSort, number> = {
        percent_change_24h: a.percentChange24h - b.percentChange24h,
        market_cap: a.marketCap - b.marketCap,
        volume_24h: a.volume24h - b.volume24h,
      };
      const diff = key[sort];
      return sortDir === "desc" ? -diff : diff;
    });
    return sorted.slice(0, limit);
  }

  async getTrending(): Promise<TrendingCoin[]> {
    return [...FIXTURE_TRENDING];
  }

  async getGlobalMetrics(): Promise<GlobalMetrics> {
    return { ...FIXTURE_GLOBAL };
  }

  async getFearGreed(): Promise<FearGreed> {
    return { ...FIXTURE_FEAR_GREED };
  }
}

/** Factory — picks live or mock from config (mock when no key). */
export function createCmcClient(config: CmcConfig): CmcClient {
  if (config.useMock || !config.apiKey) return new MockCmcClient();
  return new LiveCmcClient(config.apiKey, config.baseUrl, config.cacheTtlMs);
}
