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

// SEO desk. A domain is written bare, e.g. "stripe.com".
export type Site = {
  domain: string;
  /** Ahrefs Domain Rating, 0-100, and the domain's place in Ahrefs' global ranking. */
  rating?: number;
  globalRank?: number;
  /** Estimated monthly visits from Google search, and what that traffic would cost as ads. */
  traffic?: number;
  trafficValue?: number;
  keywords?: number;
  newKeywords?: number;
  upKeywords?: number;
  downKeywords?: number;
  lostKeywords?: number;
  /** Ranking keywords by position bucket, best first. */
  positions: { label: string; count: number }[];
  backlinks?: number;
  referringDomains?: number;
  spamScore?: number;
  brokenBacklinks?: number;
};

export type KeywordRow = {
  keyword: string;
  volume?: number;
  difficulty?: number;
  cpc?: number;
  intent?: string;
  /** Monthly search volume, oldest first. */
  trend?: number[];
  position?: number;
  previous?: number;
  traffic?: number;
  url?: string;
  /** Positions of two compared domains, for the keyword gap. */
  positionA?: number;
  positionB?: number;
};
export type SiteKeywords = { domain: string; total?: number; rows: KeywordRow[] };
export type KeywordIdeas = { seed: string; total?: number; rows: KeywordRow[] };
export type KeywordGap = { a: string; b: string; total?: number; rows: KeywordRow[] };

export type Rival = { domain: string; shared?: number; avgPosition?: number; traffic?: number; keywords?: number };
export type Rivals = { domain: string; rows: Rival[] };

export type SitePage = { url: string; traffic?: number; keywords?: number; top3?: number };
export type SitePages = { domain: string; total?: number; rows: SitePage[] };

export type RefDomain = { domain: string; rank?: number; backlinks?: number; spam?: number; firstSeen?: string };
export type SiteLinks = { domain: string; total?: number; rows: RefDomain[] };

export type SerpResult = { position: number; title: string; host: string; url?: string };
export type Serp = { keyword: string; results: SerpResult[]; features: string[]; checked?: string };

export type AuditMetric = { label: string; value: string; score?: number };
export type PageAudit = {
  url: string;
  /** Lighthouse category scores, 0-100. */
  scores: { label: string; score?: number }[];
  metrics: AuditMetric[];
  issues: { title: string; detail?: string }[];
};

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
  "site",
  "site_keywords",
  "site_rivals",
  "site_pages",
  "site_links",
  "link_history",
  "keyword_ideas",
  "keyword_gap",
  "serp",
  "page_audit",
  "discover",
] as const;
export type ToolName = (typeof TOOLS)[number];
