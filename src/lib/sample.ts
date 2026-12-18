// Deterministic illustrative data, used only when MONID_API_KEY is missing.
// Every panel fed from here is labelled SAMPLE in the interface.
import type * as T from "./types";

function seeded(key: string) {
  let h = 2166136261;
  for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const NAMES: Record<string, string> = {
  NVDA: "NVIDIA Corporation",
  AMD: "Advanced Micro Devices",
  AAPL: "Apple Inc.",
  MSFT: "Microsoft Corporation",
  TSLA: "Tesla, Inc.",
  GOOGL: "Alphabet Inc.",
  AMZN: "Amazon.com, Inc.",
  META: "Meta Platforms, Inc.",
};
const COINS: [string, string, string][] = [
  ["bitcoin", "BTC", "Bitcoin"],
  ["ethereum", "ETH", "Ethereum"],
  ["solana", "SOL", "Solana"],
  ["ripple", "XRP", "XRP"],
  ["binancecoin", "BNB", "BNB"],
  ["dogecoin", "DOGE", "Dogecoin"],
  ["cardano", "ADA", "Cardano"],
  ["chainlink", "LINK", "Chainlink"],
  ["avalanche", "AVAX", "Avalanche"],
  ["sui", "SUI", "Sui"],
];

function basePrice(key: string) {
  const r = seeded("p" + key);
  return Math.round((20 + r() * 480) * 100) / 100;
}

function series(key: string, range: string, last: number): T.Point[] {
  const n = { "1m": 23, "3m": 66, "6m": 126, "1y": 252, "5y": 260 }[range] ?? 252;
  const step = range === "5y" ? 7 * 864e5 : 864e5;
  const r = seeded(key + range);
  const out: number[] = [last];
  for (let i = 1; i < n; i++) out.push(out[i - 1] / (1 + (r() - 0.47) * 0.035));
  const end = Date.UTC(2026, 11, 18, 21);
  const closes = out.reverse();
  return closes.map((c, i) => {
    const o = i ? closes[i - 1] * (1 + (r() - 0.5) * 0.008) : c * 0.995;
    const round = (x: number) => Math.round(x * 100) / 100;
    return { t: end - (n - 1 - i) * step, c: round(c), o: round(o), h: round(Math.max(o, c) * (1 + r() * 0.012)), l: round(Math.min(o, c) * (1 - r() * 0.012)), v: Math.round(2e7 + r() * 9e7) };
  });
}

export function sample(tool: T.ToolName, p: Record<string, string>): unknown {
  const sym = (p.symbol || "NVDA").toUpperCase();
  const r = seeded(tool + sym + (p.id ?? "") + (p.query ?? ""));
  const price = basePrice(sym);
  switch (tool) {
    case "quote": {
      const changePct = Math.round((r() - 0.45) * 600) / 100;
      const change = Math.round(price * changePct) / 100;
      return {
        symbol: sym,
        name: NAMES[sym] ?? sym + " Corp.",
        price,
        change,
        changePct,
        open: price - change * 0.6,
        high: price * 1.012,
        low: price * 0.985,
        prevClose: price - change,
        volume: Math.round(2e6 + r() * 8e7),
        marketCap: Math.round(price * (2e8 + r() * 2.4e10)),
        pe: Math.round((12 + r() * 50) * 10) / 10,
        week52High: price * 1.18,
        week52Low: price * 0.62,
        exchange: "NASDAQ",
      } satisfies T.Quote;
    }
    case "history":
      return { symbol: sym, range: p.range || "1y", points: series(sym, p.range || "1y", price) } satisfies T.History;
    case "financials": {
      let rev = 4e9 + r() * 3e10;
      return {
        symbol: sym,
        periods: ["Q4 25", "Q1 26", "Q2 26", "Q3 26"].map((label) => {
          rev *= 1 + (r() - 0.3) * 0.2;
          const margin = 0.12 + r() * 0.3;
          return { label, revenue: rev, grossProfit: rev * (margin + 0.3), netIncome: rev * margin, margin };
        }),
      } satisfies T.Financials;
    }
    case "insiders":
      return {
        symbol: sym,
        trades: ["A. Rivera", "J. Okafor", "M. Lindqvist", "S. Tanaka", "D. Mercer", "P. Novak"].map((insider, i) => {
          const shares = Math.round(2000 + r() * 90000);
          const px = price * (0.9 + r() * 0.15);
          return {
            date: `2026-12-${String(16 - i * 2).padStart(2, "0")}`,
            insider,
            title: ["CEO", "CFO", "Director", "EVP", "Director", "General Counsel"][i],
            side: r() > 0.7 ? "Buy" : "Sell",
            shares,
            price: px,
            value: shares * px,
          };
        }),
      } satisfies T.Insiders;
    case "holders":
      return {
        symbol: sym,
        holders: ["Northgate Index Trust", "Calder Asset Mgmt", "Harbour Street Advisors", "Pell & Wren Capital", "Altamont Partners", "Kestrel Global"].map(
          (name, i) => {
            const pct = (8.4 - i * 1.1 + r()) / 100;
            return { name, pct, shares: pct * 2.4e9, value: pct * 2.4e9 * price, change: (r() - 0.5) * 0.08 };
          },
        ),
      } satisfies T.Holders;
    case "options": {
      const base = Math.round(price / 5) * 5;
      const leg = (call: boolean) =>
        [-3, -2, -1, 0, 1, 2, 3].map((k) => {
          const strike = base + k * 5;
          const intrinsic = Math.max(0, call ? price - strike : strike - price);
          const last = Math.round((intrinsic + 2 + r() * 4) * 100) / 100;
          return { strike, last, bid: last - 0.05, ask: last + 0.05, volume: Math.round(r() * 9000), oi: Math.round(r() * 40000), iv: 0.25 + r() * 0.4 };
        });
      return { symbol: sym, expiry: "2027-01-15", spot: price, calls: leg(true), puts: leg(false) } satisfies T.Options;
    }
    case "news":
      return {
        topic: p.symbol || p.query || "Markets",
        items: [
          "posts results ahead of estimates",
          "outlines next year's capital spending",
          "draws analyst upgrade after guidance",
          "faces new supply questions",
          "announces buyback extension",
        ].map((tail, i) => ({ title: `${p.symbol ? sym : "Sample Co."} ${tail}`, source: ["Sample Wire", "Sample Desk"][i % 2], time: `${i + 1}h ago` })),
      } satisfies T.News;
    case "movers": {
      const list = (dir: number) =>
        Object.keys(NAMES)
          .slice(0, 5)
          .map((symbol) => ({ symbol, name: NAMES[symbol], price: basePrice(symbol), changePct: dir * Math.round((1 + r() * 7) * 100) / 100 }));
      return { nasdaq100: list(1), gainers: list(1), losers: list(-1), active: list(1).map((m, i) => ({ ...m, changePct: (i % 2 ? -1 : 1) * (m.changePct ?? 0) / 3 })) } satisfies T.Movers;
    }
    case "coins":
      return {
        coins: COINS.slice(0, Math.min(Number(p.limit) || 10, 10)).map(([id, symbol, name], i) => {
          const cp = basePrice(id) * (i === 0 ? 220 : i === 1 ? 9 : 0.6);
          return { id, symbol, name, rank: i + 1, price: cp, change24h: (seeded("c" + id)() - 0.5) * 12, ath: cp * (1.2 + seeded("w" + id)()), marketCap: cp * (1e7 + seeded("m" + id)() * 4e8), volume24h: cp * 1e6 * (1 + i) };
        }),
      } satisfies T.Coins;
    case "coin": {
      const all = (sample("coins", { limit: "10" }) as T.Coins).coins;
      return all.find((c) => c.id === p.id || c.symbol.toLowerCase() === (p.id || "").toLowerCase()) ?? all[0];
    }
    case "coin_history": {
      const coin = sample("coin", p) as T.CoinRow;
      return { symbol: coin.symbol, range: p.range || "1m", points: series(coin.id, p.range || "1m", coin.price).map(({ t, c }) => ({ t, c })) } satisfies T.History;
    }
    case "fear_greed": {
      const value = Math.round(20 + r() * 60);
      return { value, label: value < 30 ? "Fear" : value < 55 ? "Neutral" : "Greed", history: series("fg", "1m", value).map((x) => ({ t: x.t, c: Math.round(Math.max(5, Math.min(95, x.c))) })) } satisfies T.FearGreed;
    }
    case "odds":
      return {
        query: p.query || "",
        markets: ["by March", "by June", "before year end"].map((when, i) => ({ question: `${p.query || "Sample event"} ${when}?`, venue: i % 2 ? "Kalshi" : "Polymarket", yes: Math.round((0.2 + r() * 0.6) * 100) / 100, volume: Math.round(r() * 4e6) })),
      } satisfies T.Odds;
    default:
      return {};
  }
}
