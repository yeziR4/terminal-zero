// Live adapters: one or two Monid calls per tool, mapped into the normalised shapes in types.ts.
// Each mapping was written against a real payload from that endpoint.
import type * as T from "./types";
import { MonidError } from "./errors";
import type { Run } from "./monid";
import { seoAdapters } from "./seo";

type Call = { provider: string; endpoint: string; run: Run };
type Runner = (provider: string, endpoint: string, input: unknown) => Promise<Run>;
export type Adapter = (params: Record<string, string>, run: Runner) => Promise<{ data: unknown; calls: Call[] }>;

/** "$1,234.5", "+2.07", "1.941%", "3.32T" -> number. Empty and "--" -> undefined. */
export function num(value: unknown): number | undefined {
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value !== "string") return undefined;
  const text = value.replace(/[$,%\s]/g, "");
  const match = text.match(/^([+-]?\d*\.?\d+)([KMBT])?$/i);
  if (!match) return undefined;
  const scale = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 }[(match[2] ?? "").toUpperCase()] ?? 1;
  return Number(match[1]) * scale;
}
const rows = (table: any): any[] => (Array.isArray(table?.rows) ? table.rows : []);
const range = (value: unknown) => String(value ?? "").split(/\s+-\s+/).map(num) as [number?, number?];
const day = (text: string) => {
  const [m, d, y] = String(text).split("/").map(Number);
  return Date.UTC(y, m - 1, d, 21);
};
const DAYS: Record<string, number> = { "1m": 23, "3m": 66, "6m": 127, "1y": 253, "5y": 1265 };
export const spanDays = (r: string) => DAYS[r] ?? 253;

async function nasdaqHistory(symbol: string, span: string, run: Runner) {
  const want = spanDays(span);
  const from = new Date(Date.now() - (want / 0.69) * 864e5).toISOString().slice(0, 10); // trading days to calendar days
  const call = await run("nasdaq", "/get_stock_historical_quotes", {
    queryParams: { symbol, limit: want + 5, from_date: from },
  });
  let points: T.Point[] = rows((call.output as any)?.data?.data?.tradesTable)
    .map((r) => ({ t: day(r.date), c: num(r.close), o: num(r.open), h: num(r.high), l: num(r.low), v: num(r.volume) }))
    .filter((p) => p.c !== undefined && !Number.isNaN(p.t))
    .map((p) => p as T.Point)
    .sort((a, b) => a.t - b.t);
  // Long ranges are folded into weekly bars: first open, highest high, lowest low, last close, summed volume.
  if (points.length > 400) {
    const weeks: T.Point[] = [];
    for (let i = 0; i < points.length; i += 5) {
      const week = points.slice(i, i + 5);
      const highs = week.map((p) => p.h ?? p.c);
      const lows = week.map((p) => p.l ?? p.c);
      weeks.push({ t: week[week.length - 1].t, o: week[0].o ?? week[0].c, h: Math.max(...highs), l: Math.min(...lows), c: week[week.length - 1].c, v: week.reduce((sum, p) => sum + (p.v ?? 0), 0) });
    }
    points = weeks;
  }
  return { points, call: { provider: "nasdaq", endpoint: "/get_stock_historical_quotes", run: call } };
}

async function coinRows(ids: string, limit: number, run: Runner) {
  const call = await run("crawl4ai", "/coingecko/markets", { body: ids ? { coins: ids, limit: 20 } : { limit } });
  const coins: T.CoinRow[] = ((call.output as any)?.rows ?? []).map((r: any) => ({
    id: r.id,
    symbol: String(r.symbol ?? "").toUpperCase(),
    name: r.name,
    rank: r.rank,
    price: r.price,
    change24h: r.change_24h,
    ath: r.ath,
    marketCap: r.market_cap,
    volume24h: r.volume_24h,
  }));
  return { coins, call: { provider: "crawl4ai", endpoint: "/coingecko/markets", run: call } };
}

const TITLE = /^(.*?[a-zI.)])\s*((?:EVP|SVP|VP|CEO|CFO|COO|CTO|CAO|CIO|Director|Insider|Major Shareholder|General Counsel|President|Chairman|Chief [A-Za-z ]+|Treasurer|Secretary|House|Senate)\b.*)$/;

export const adapters: Record<Exclude<T.ToolName, "discover">, Adapter> = {
  ...seoAdapters,

  async quote({ symbol }, run) {
    const sym = symbol.toUpperCase();
    const [quote, stats] = await Promise.allSettled([
      run("nasdaq", "/get_stock_quote", { queryParams: { symbol: sym } }),
      run("stockanalysis", "/get_stock_statistics", { queryParams: { symbol: sym } }),
    ]);
    if (quote.status === "rejected") throw quote.reason;
    const d = (quote.value.output as any)?.data?.data;
    const p = d?.primaryData;
    const price = num(p?.lastSalePrice);
    if (!d || price === undefined) throw new MonidError(`No quote came back for ${sym}.`, 404);
    const [low, high] = range(d.keyStats?.dayrange?.value);
    const [low52, high52] = range(d.keyStats?.fiftyTwoWeekHighLow?.value);
    const calls: Call[] = [{ provider: "nasdaq", endpoint: "/get_stock_quote", run: quote.value }];
    let marketCap: number | undefined;
    let pe: number | undefined;
    if (stats.status === "fulfilled") {
      const s = (stats.value.output as any)?.data;
      const pick = (group: string, id: string) => (s?.[group]?.data ?? []).find((x: any) => x.id === id);
      marketCap = num(pick("valuation", "marketcap")?.hover) ?? num(pick("valuation", "marketcap")?.value);
      pe = num(pick("ratios", "pe")?.value);
      calls.push({ provider: "stockanalysis", endpoint: "/get_stock_statistics", run: stats.value });
    }
    const data: T.Quote = {
      symbol: sym,
      name: String(d.companyName ?? sym).replace(/\s+(Common Stock|Common|Class [A-Z].*|Ordinary Shares.*)\s*$/i, "").trim(),
      price,
      change: num(p.netChange) ?? 0,
      changePct: num(p.percentageChange) ?? 0,
      prevClose: num(d.secondaryData?.lastSalePrice),
      high,
      low,
      week52High: high52,
      week52Low: low52,
      volume: num(String(p.volume ?? "").split(".")[0]),
      marketCap,
      pe,
      exchange: String(d.exchange ?? "").split("-")[0] || undefined,
      session: d.marketStatus,
    };
    return { data, calls };
  },

  async history({ symbol, range: span = "1y" }, run) {
    const sym = symbol.toUpperCase();
    const { points, call } = await nasdaqHistory(sym, span, run);
    return { data: { symbol: sym, range: span, points } satisfies T.History, calls: [call] };
  },

  async financials({ symbol }, run) {
    const sym = symbol.toUpperCase();
    const call = await run("nasdaq", "/get_stock_financials", { queryParams: { symbol: sym, frequency: 2 } });
    const table = (call.output as any)?.data?.data?.incomeStatementTable;
    const line = (label: RegExp) => rows(table).find((r) => label.test(r.value1)) ?? {};
    const revenue = line(/^Total Revenue$/i);
    const gross = line(/^Gross Profit$/i);
    const net = line(/^Net Income$/i);
    // Nasdaq reports these statements in thousands of dollars.
    const k = (v: unknown) => (num(v) === undefined ? undefined : num(v)! * 1000);
    const periods: T.Period[] = ["value5", "value4", "value3", "value2"]
      .filter((key) => table?.headers?.[key])
      .map((key) => {
        const rev = k(revenue[key]);
        const ni = k(net[key]);
        return { label: String(table.headers[key]), revenue: rev, grossProfit: k(gross[key]), netIncome: ni, margin: rev && ni !== undefined ? ni / rev : undefined };
      });
    return { data: { symbol: sym, periods } satisfies T.Financials, calls: [{ provider: "nasdaq", endpoint: "/get_stock_financials", run: call }] };
  },

  async insiders({ symbol }, run) {
    const sym = symbol.toUpperCase();
    const call = await run("marketbeat", "/get_insider_trades", { queryParams: { ticker: sym } });
    const trades: T.InsiderTrade[] = ((call.output as any)?.data?.items ?? []).slice(0, 25).map((r: any) => {
      const who = String(r.Insider ?? "").trim();
      const split = who.match(TITLE);
      return {
        date: r["Transaction Date"],
        insider: split ? split[1].trim() : who,
        title: split?.[2],
        side: /buy/i.test(r["Buy/Sell"]) ? "Buy" : "Sell",
        shares: num(r["Number of Shares"]),
        price: num(r["Average Share Price"]),
        value: num(r["Total Transaction"]),
        band: /\d\s*-\s*\$/.test(r["Total Transaction"] ?? "") ? String(r["Total Transaction"]).replace(/\s*-\s*/, "–") : undefined,
      };
    });
    return { data: { symbol: sym, trades } satisfies T.Insiders, calls: [{ provider: "marketbeat", endpoint: "/get_insider_trades", run: call }] };
  },

  async holders({ symbol }, run) {
    const sym = symbol.toUpperCase();
    const call = await run("nasdaq", "/get_stock_institutional_holdings", { queryParams: { symbol: sym, limit: 12 } });
    const d = (call.output as any)?.data?.data;
    const outstanding = (num(d?.ownershipSummary?.ShareoutstandingTotal?.value) ?? 0) * 1e6; // reported in millions
    const holders: T.Holder[] = rows(d?.holdingsTransactions?.table).map((r) => {
      const shares = num(r.sharesHeld);
      const value = num(r.marketValue);
      const change = num(r.sharesChangePCT);
      return { name: r.ownerName, shares, pct: shares && outstanding ? shares / outstanding : undefined, value: value === undefined ? undefined : value * 1000, change: change === undefined ? undefined : change / 100 };
    });
    return {
      data: { symbol: sym, holders, institutionalPct: num(d?.ownershipSummary?.SharesOutstandingPCT?.value) } satisfies T.Holders,
      calls: [{ provider: "nasdaq", endpoint: "/get_stock_institutional_holdings", run: call }],
    };
  },

  async options({ symbol }, run) {
    const sym = symbol.toUpperCase();
    const call = await run("nasdaq", "/get_stock_option_chain", { queryParams: { symbol: sym, limit: 400 } });
    const d = (call.output as any)?.data?.data;
    const spot = num(String(d?.lastTrade ?? "").match(/\$([\d,.]+)/)?.[1]);
    const all = rows(d?.table);
    let expiry = "";
    const first: any[] = [];
    for (const r of all) {
      if (r.expirygroup) {
        if (expiry) break; // only the nearest expiry
        expiry = r.expirygroup;
      } else if (num(r.strike) !== undefined) first.push(r);
    }
    // Keep the strikes around the money.
    const sorted = first.sort((a, b) => num(a.strike)! - num(b.strike)!);
    const mid = spot === undefined ? Math.floor(sorted.length / 2) : sorted.findIndex((r) => num(r.strike)! >= spot);
    const near = sorted.slice(Math.max(0, (mid < 0 ? sorted.length : mid) - 6), (mid < 0 ? sorted.length : mid) + 6);
    const leg = (prefix: "c_" | "p_"): T.Contract[] =>
      near.map((r) => ({ strike: num(r.strike)!, last: num(r[prefix + "Last"]), bid: num(r[prefix + "Bid"]), ask: num(r[prefix + "Ask"]), volume: num(r[prefix + "Volume"]), oi: num(r[prefix + "Openinterest"]) }));
    return { data: { symbol: sym, expiry, spot, calls: leg("c_"), puts: leg("p_") } satisfies T.Options, calls: [{ provider: "nasdaq", endpoint: "/get_stock_option_chain", run: call }] };
  },

  async news({ symbol, query }, run) {
    if (symbol) {
      const sym = symbol.toUpperCase();
      const call = await run("nasdaq", "/get_stock_news", { queryParams: { symbol: sym, limit: 8 } });
      const items: T.NewsItem[] = rows((call.output as any)?.data?.data).map((r) => ({
        title: r.title,
        source: r.publisher,
        time: r.ago || r.created,
        url: r.url ? (String(r.url).startsWith("http") ? r.url : "https://www.nasdaq.com" + r.url) : undefined,
      }));
      return { data: { topic: sym, items } satisfies T.News, calls: [{ provider: "nasdaq", endpoint: "/get_stock_news", run: call }] };
    }
    const call = await run("litescrape", "/google/news", { queryParams: { q: query || "markets", limit: 8 } });
    const items: T.NewsItem[] = ((call.output as any)?.articles ?? []).map((a: any) => ({
      title: a.source && String(a.title).endsWith(" - " + a.source) ? String(a.title).slice(0, -(a.source.length + 3)) : a.title,
      source: a.source,
      url: a.link,
      time: a.published_at ? new Date(a.published_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : undefined,
    }));
    return { data: { topic: query || "markets", items } satisfies T.News, calls: [{ provider: "litescrape", endpoint: "/google/news", run: call }] };
  },

  async movers(_params, run) {
    const call = await run("nasdaq", "/get_market_movers", { queryParams: { asset_class: "stocks" } });
    const stocks = (call.output as any)?.data?.data?.STOCKS ?? {};
    const list = (key: string): T.Mover[] => {
      const all = rows(stocks[key]?.table).map((r) => ({ symbol: r.symbol, name: String(r.name ?? "").trim(), price: num(r.lastSalePrice), changePct: num(r.change) }));
      const liquid = all.filter((m) => (m.price ?? 0) >= 1); // drop sub-dollar warrants and rights when real stocks remain
      return (liquid.length ? liquid : all).slice(0, 8);
    };
    const nasdaq100 = list("Nasdaq100Movers").map((m) => ({ ...m, name: m.name?.replace(/\s+(Common Stock|Class [A-Z].*|American Depositary.*)$/i, "") })).sort((a, b) => Math.abs(b.changePct ?? 0) - Math.abs(a.changePct ?? 0));
    return {
      data: { nasdaq100, gainers: list("MostAdvanced"), losers: list("MostDeclined"), active: list("MostActiveByDollarVolume") } satisfies T.Movers,
      calls: [{ provider: "nasdaq", endpoint: "/get_market_movers", run: call }],
    };
  },

  async coins({ limit }, run) {
    const { coins, call } = await coinRows("", Math.min(Math.max(Number(limit) || 15, 5), 50), run);
    return { data: { coins } satisfies T.Coins, calls: [call] };
  },

  async coin({ id }, run) {
    const { coins, call } = await coinRows(id.toLowerCase(), 1, run);
    if (!coins[0]) throw new MonidError(`No coin called "${id}" was found.`, 404);
    return { data: coins[0], calls: [call] };
  },

  async coin_history({ id, range: span = "1y" }, run) {
    const coin = id.toLowerCase();
    const days = { "1m": 30, "3m": 91, "6m": 182, "1y": 365, "5y": 1825 }[span] ?? 365;
    const step = Math.ceil(days / 365); // the provider returns at most 500 points
    const end = Math.floor(Date.now() / 36e5) * 3600; // on the hour, so repeat views share one call
    const call = await run("defillama", "/coins/chart/{coins}", {
      pathParams: { coins: "coingecko:" + coin },
      queryParams: { end, span: Math.floor(days / step), period: step + "d" },
    });
    const series = (call.output as any)?.coins?.["coingecko:" + coin];
    const points: T.Point[] = ((series?.prices ?? []) as any[]).map((p) => ({ t: p.timestamp * 1000, c: p.price })).sort((x, y) => x.t - y.t);
    if (points.length < 2) throw new MonidError(`No price history is listed for "${id}".`, 404);
    return { data: { symbol: series.symbol ?? coin.toUpperCase(), range: span, points } satisfies T.History, calls: [{ provider: "defillama", endpoint: "/coins/chart/{coins}", run: call }] };
  },

  async fear_greed(_params, run) {
    const from = new Date(Date.now() - 45 * 864e5).toISOString().slice(0, 10);
    const call = await run("surf", "/market/fear-greed", { queryParams: { from } });
    const series = (((call.output as any)?.data ?? []) as any[]).filter((r) => typeof r.value === "number").sort((a, b) => a.timestamp - b.timestamp).slice(-30);
    const last = series.at(-1);
    if (!last) throw new MonidError("The Fear & Greed index did not come back.", 404);
    return {
      data: { value: last.value, label: last.classification, history: series.map((r) => ({ t: r.timestamp * 1000, c: r.value })) } satisfies T.FearGreed,
      calls: [{ provider: "surf", endpoint: "/market/fear-greed", run: call }],
    };
  },

  async odds({ query }, run) {
    const endpoint = "/api/v1/pm/polymarket/markets";
    const calls: Call[] = [];
    const search = async (text: string) => {
      const call = await run("blockrun.ai", endpoint, { queryParams: { search: text, status: "open", sort: "volume", limit: 12 } });
      calls.push({ provider: "blockrun.ai", endpoint, run: call });
      return (((call.output as any)?.markets ?? []) as any[]).filter((m) => m.status === "open");
    };
    // The venue matches the whole phrase, so a miss is retried once on the most specific word.
    const words = query.split(/\s+/).filter((w) => w.length > 2);
    let found = await search(query);
    if (!found.length && words.length > 1) found = await search([...words].sort((x, y) => y.length - x.length)[0]);
    const markets = found
      .map((m) => {
        const yes = (m.outcomes ?? []).find((o: any) => /^yes$/i.test(o.label)) ?? m.outcomes?.[0];
        const price = typeof yes?.price === "number" ? yes.price : undefined;
        return {
          contested: price !== undefined && price > 0.03 && price < 0.97,
          market: { question: m.title, venue: "Polymarket", yes: price, volume: m.total_volume_usd, url: m.event_slug ? "https://polymarket.com/event/" + m.event_slug : undefined } satisfies T.Market,
        };
      })
      // Contested markets first; the feed is already ordered by volume.
      .sort((x, y) => Number(y.contested) - Number(x.contested));
    return { data: { query, markets: markets.slice(0, 6).map((m) => m.market) } satisfies T.Odds, calls };
  },
};
