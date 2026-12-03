/**
 * Configuration — everything comes from the environment.
 *
 * No API key is ever hard-coded or committed. When CMC_API_KEY is absent
 * (the normal state until alesha supplies her key), the app runs in MOCK
 * mode on fixture data so every tool and test still works.
 */
export interface CmcConfig {
  /** CoinMarketCap Pro API key, or undefined when not set. */
  apiKey: string | undefined;
  /** True = serve fixture data instead of calling the live API. */
  useMock: boolean;
  /** Pro API base URL (override for tests only). */
  baseUrl: string;
  /** In-memory cache TTL for live responses (ms). */
  cacheTtlMs: number;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): CmcConfig {
  const apiKey = env.CMC_API_KEY?.trim() || undefined;
  const useMock =
    env.CMC_USE_MOCK === "true"
      ? true
      : env.CMC_USE_MOCK === "false"
        ? false
        : !apiKey; // default: mock when there is no key
  return {
    apiKey,
    useMock,
    baseUrl: env.CMC_API_BASE_URL?.trim() || "https://pro-api.coinmarketcap.com",
    cacheTtlMs: 60_000,
  };
}

export function describeMode(config: CmcConfig): string {
  return config.useMock
    ? "MOCK (fixture data — set CMC_API_KEY for live CoinMarketCap data)"
    : "LIVE (CoinMarketCap Pro API)";
}
