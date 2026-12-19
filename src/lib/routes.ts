// Which Monid endpoint each panel calls, with its list price per call.
// Shown inside a panel while its call is running; the receipt that comes back carries the amount actually billed.
import type { ToolName } from "./types";

export type Route = { provider: string; endpoint: string; price: number };

const R = (provider: string, endpoint: string, price: number): Route => ({ provider, endpoint, price });

export function routesFor(tool: ToolName, params: Record<string, unknown> = {}): Route[] {
  switch (tool) {
    case "quote":
      return [R("nasdaq", "/get_stock_quote", 0.01), R("stockanalysis", "/get_stock_statistics", 0.01)];
    case "history":
      return [R("nasdaq", "/get_stock_historical_quotes", 0.01)];
    case "financials":
      return [R("nasdaq", "/get_stock_financials", 0.01)];
    case "insiders":
      return [R("marketbeat", "/get_insider_trades", 0.01)];
    case "holders":
      return [R("nasdaq", "/get_stock_institutional_holdings", 0.01)];
    case "options":
      return [R("nasdaq", "/get_stock_option_chain", 0.01)];
    case "news":
      return [params.symbol ? R("nasdaq", "/get_stock_news", 0.01) : R("litescrape", "/google/news", 0.00015)];
    case "movers":
      return [R("nasdaq", "/get_market_movers", 0.01)];
    case "coins":
    case "coin":
      return [R("crawl4ai", "/coingecko/markets", 0.00099)];
    case "coin_history":
      return [R("defillama", "/coins/chart/{coins}", 0.0003)];
    case "fear_greed":
      return [R("surf", "/market/fear-greed", 0.012)];
    case "odds":
      return [R("blockrun.ai", "/api/v1/pm/polymarket/markets", 0.0085)];
    case "site":
      return [R("ahrefs", "/site-explorer/domain-rating", 0.0013), R("dataforseo", "/labs/domain-rank-overview", 0.0121), R("dataforseo", "/backlinks/summary", 0.024)];
    case "site_keywords":
      return [R("dataforseo", "/labs/ranked-keywords", 0.015)];
    case "site_rivals":
      return [R("dataforseo", "/labs/competitors-domain", 0.0133)];
    case "site_pages":
      return [R("dataforseo", "/labs/relevant-pages", 0.0132)];
    case "site_links":
      return [R("dataforseo", "/backlinks/referring-domains", 0.0245)];
    case "link_history":
      return [R("dataforseo", "/backlinks/history", 0.0249)];
    case "keyword_ideas":
      return [R("dataforseo", "/labs/keyword-suggestions", 0.015)];
    case "keyword_gap":
      return [R("dataforseo", "/labs/domain-intersection", 0.0144)];
    case "serp":
      return [R("dataforseo", "/serp/google-organic", 0.002)];
    case "page_audit":
      return [R("dataforseo", "/onpage/lighthouse", 0.005)];
    case "discover":
      return [R("monid", "/public/v1/endpoints", 0)];
  }
}
