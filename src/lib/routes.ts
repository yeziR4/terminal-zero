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
    case "discover":
      return [R("monid", "/public/v1/endpoints", 0)];
  }
}
