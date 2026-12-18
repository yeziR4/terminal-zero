// Normalised shapes every panel reads. Monid adapters map raw provider payloads into these.

export type Receipt = {
  tool: string;
  provider: string;
  endpoint: string;
  cost: number; // USD billed by Monid for this call
  cached: boolean;
  sample: boolean;
  at: number;
  /** How long the call took, in milliseconds. 0 for cached and sample results. */
  ms: number;
};

export type Envelope<T> = { data: T; receipts: Receipt[] };

export type Quote = {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePct: number;
  open?: number;
  high?: number;
  low?: number;
  prevClose?: number;
  volume?: number;
  marketCap?: number;
  pe?: number;
  week52High?: number;
  week52Low?: number;
  exchange?: string;
  session?: string;
};

/** c is the close. Stock history also carries open, high, low and volume. */
export type Point = { t: number; c: number; o?: number; h?: number; l?: number; v?: number };
export type History = { symbol: string; range: string; points: Point[] };

export type Period = { label: string; revenue?: number; grossProfit?: number; netIncome?: number; margin?: number };
export type Financials = { symbol: string; periods: Period[] };

export type InsiderTrade = {
  date: string;
  insider: string;
  title?: string;
  side: "Buy" | "Sell";
  /** Disclosed value range, for filings that report a band instead of a figure. */
  band?: string;
  shares?: number;
  price?: number;
  value?: number;
};
export type Insiders = { symbol: string; trades: InsiderTrade[] };

export type Holder = { name: string; shares?: number; pct?: number; value?: number; change?: number };
export type Holders = { symbol: string; holders: Holder[]; institutionalPct?: number };

export type Contract = { strike: number; last?: number; bid?: number; ask?: number; volume?: number; oi?: number; iv?: number };
export type Options = { symbol: string; expiry: string; spot?: number; calls: Contract[]; puts: Contract[] };

export type NewsItem = { title: string; source?: string; url?: string; time?: string };
export type News = { topic: string; items: NewsItem[] };

export type Mover = { symbol: string; name?: string; price?: number; changePct?: number };
export type Movers = { nasdaq100: Mover[]; gainers: Mover[]; losers: Mover[]; active: Mover[] };

export type CoinRow = {
  id: string;
  symbol: string;
  name: string;
  rank?: number;
  price: number;
  change24h?: number;
  ath?: number;
  marketCap?: number;
  volume24h?: number;
};
export type Coins = { coins: CoinRow[] };

export type FearGreed = { value: number; label: string; history: Point[] };

export type Market = { question: string; venue: string; yes?: number; volume?: number; url?: string };
export type Odds = { query: string; markets: Market[] };

export type CatalogTool = { provider: string; endpoint: string; name: string; description: string; price: string };
export type Catalog = { query: string; tools: CatalogTool[] };

export const TOOLS = [
  "quote",
  "history",
  "financials",
  "insiders",
  "holders",
  "options",
  "news",
  "movers",
  "coins",
  "coin",
  "coin_history",
  "fear_greed",
  "odds",
  "discover",
] as const;
export type ToolName = (typeof TOOLS)[number];
