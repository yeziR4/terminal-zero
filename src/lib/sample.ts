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
    // SEO desk
    case "site":
    case "site_keywords":
    case "site_rivals":
    case "site_pages":
    case "site_links":
    case "link_history":
    case "keyword_ideas":
    case "keyword_gap":
    case "serp":
    case "page_audit":
      return seo(tool, p);
    default:
      return {};
  }
}

const clean = (value: string | undefined, fallback: string) => (value || fallback).toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/^www\./, "").split(/[/?#\s]/)[0] || fallback;
const RIVALS = ["northwind.io", "paperlane.com", "harborpay.com", "tallyworks.co", "ledgerly.app", "brightdesk.com", "quillstack.io", "fernbank.com"];
const TOPICS = ["pricing", "api", "login", "alternatives", "review", "integrations", "invoice template", "payment links", "checkout", "subscriptions", "fees", "docs", "for startups", "vs competitors"];
const INTENTS = ["informational", "commercial", "navigational", "transactional"];

function seo(tool: T.ToolName, p: Record<string, string>): unknown {
  const domain = clean(p.domain, "example.com");
  const brand = domain.split(".")[0];
  const r = seeded(tool + domain + (p.keyword ?? "") + (p.a ?? "") + (p.b ?? "") + (p.url ?? ""));
  const size = seeded("size" + domain)(); // one scale per domain, so its panels agree with each other
  const pick = <V,>(list: V[]) => list[Math.floor(r() * list.length)];
  const kw = (text: string): T.KeywordRow => {
    const volume = Math.round((200 + r() * r() * 90000) / 10) * 10;
    return { keyword: text, volume, difficulty: Math.round(5 + r() * 85), cpc: Math.round((0.4 + r() * 18) * 100) / 100, intent: pick(INTENTS) };
  };
  switch (tool) {
    case "site": {
      const keywords = Math.round(4000 + size * 160000);
      const shares = [0.05, 0.09, 0.22, 0.2, 0.3, 0.14];
      return {
        domain,
        rating: Math.round(48 + size * 46),
        globalRank: Math.round(400 + (1 - size) * 90000),
        traffic: Math.round(keywords * (3 + r() * 5)),
        trafficValue: Math.round(keywords * (20 + r() * 40)),
        keywords,
        newKeywords: Math.round(keywords * 0.21),
        upKeywords: Math.round(keywords * 0.17),
        downKeywords: Math.round(keywords * 0.14),
        lostKeywords: Math.round(keywords * 0.19),
        positions: ["1", "2-3", "4-10", "11-20", "21-50", "51-100"].map((label, i) => ({ label, count: Math.round(keywords * shares[i]) })),
        backlinks: Math.round(2e5 + size * 9e7),
        referringDomains: Math.round(3000 + size * 480000),
        spamScore: Math.round(1 + r() * 8),
        brokenBacklinks: Math.round(900 + size * 400000),
      } satisfies T.Site;
    }
    case "site_keywords":
      return {
        domain,
        total: Math.round(4000 + size * 160000),
        rows: TOPICS.map((topic, i) => {
          const row = kw(i === 0 ? brand : brand + " " + topic);
          const position = Math.max(1, Math.round(1 + r() * r() * 14));
          return { ...row, position, previous: r() > 0.25 ? Math.max(1, position + Math.round((r() - 0.45) * 6)) : undefined, traffic: Math.round(((row.volume ?? 0) * 0.3) / position), url: i < 2 ? "/" : "/" + topic.replace(/ /g, "-") };
        }).sort((a, b) => (b.traffic ?? 0) - (a.traffic ?? 0)),
      } satisfies T.SiteKeywords;
    case "site_rivals":
      return {
        domain,
        rows: RIVALS.filter((rival) => rival !== domain).map((rival, i) => ({ domain: rival, shared: Math.round((30000 - i * 3200) * (0.4 + size)), avgPosition: 12 + r() * 22, traffic: Math.round(4e4 + r() * 5e6), keywords: Math.round(2e4 + r() * 1.2e6) })),
      } satisfies T.Rivals;
    case "site_pages":
      return {
        domain,
        total: Math.round(300 + size * 9000),
        rows: ["/", "/pricing", "/login", "/docs/getting-started", "/blog/what-is-a-payment-link", "/customers", "/integrations", "/careers"].map((path, i) => ({
          url: "https://" + domain + path,
          traffic: Math.round((120000 * (0.3 + size)) / (i + 1) ** 1.3),
          keywords: Math.round(60 + r() * 900),
          top3: Math.round(4 + r() * 120),
        })),
      } satisfies T.SitePages;
    case "site_links":
      return {
        domain,
        total: Math.round(3000 + size * 480000),
        rows: ["opendocs.org", "weeklybuild.dev", "fieldnotes.blog", "stackledger.com", "launchboard.io", "citywire.news", "makersguild.co", "atlasindex.net", "devdigest.email", "papertrail.wiki"].map((source, i) => ({
          domain: source,
          rank: 91 - i * 3 - Math.round(r() * 2),
          backlinks: Math.round(4 + r() * r() * 9000),
          spam: Math.round(r() * 12),
          firstSeen: `${2019 + Math.floor(r() * 7)}-${String(1 + Math.floor(r() * 12)).padStart(2, "0")}-${String(1 + Math.floor(r() * 27)).padStart(2, "0")}`,
        })),
      } satisfies T.SiteLinks;
    case "link_history": {
      const points: T.Point[] = [];
      let value = (3000 + size * 480000) * 0.72;
      for (let i = 23; i >= 0; i--) {
        value *= 1 + (r() - 0.3) * 0.04;
        points.push({ t: Date.UTC(2026, 11 - i, 0), c: Math.round(value) });
      }
      return { symbol: domain, range: "2y", points } satisfies T.History;
    }
    case "keyword_ideas": {
      const seed = (p.keyword || "seo tools").toLowerCase();
      const forms = ["", "best ", "free ", "", "", "", "", "", "", "", "", ""];
      const tails = ["", "", "", " for small business", " pricing", " comparison", " open source", " for beginners", " examples", " template", " alternatives", " checklist"];
      return {
        seed,
        total: Math.round(400 + r() * 4000),
        rows: tails
          .map((tail, i) => ({ ...kw(forms[i] + seed + tail), trend: Array.from({ length: 12 }, (_, m) => Math.round(400 + 300 * Math.sin((m + i) / 2) + r() * 250)) }))
          .sort((a, b) => (b.volume ?? 0) - (a.volume ?? 0)),
      } satisfies T.KeywordIdeas;
    }
    case "keyword_gap": {
      const a = clean(p.a, "example.com");
      const b = clean(p.b, "example.org");
      return {
        a,
        b,
        total: Math.round(800 + r() * 12000),
        rows: TOPICS.slice(0, 12)
          .map((topic) => ({ ...kw("online " + topic), positionA: Math.max(1, Math.round(1 + r() * 30)), positionB: Math.max(1, Math.round(1 + r() * 30)) }))
          .sort((x, y) => (y.volume ?? 0) - (x.volume ?? 0)),
      } satisfies T.KeywordGap;
    }
    case "serp": {
      const keyword = p.keyword || "seo tools";
      return {
        keyword,
        features: ["AI Overview", "People also ask", "Related searches"],
        checked: "2026-12-18 20:22",
        results: ["Guide to", "Best", "What is", "Top 10", "How to choose", "A plain review of", "Free", "Compare"].map((lead, i) => ({ position: i + 1, title: `${lead} ${keyword}`, host: [...RIVALS, "example.com"][i], url: "https://" + [...RIVALS, "example.com"][i] })),
      } satisfies T.Serp;
    }
    default: {
      const address = p.url || "example.com";
      return {
        url: /^https?:/.test(address) ? address : "https://" + address,
        scores: ["Performance", "Accessibility", "Best practices", "SEO"].map((label) => ({ label, score: Math.round(58 + r() * 42) })),
        metrics: [
          { label: "Largest paint", value: (0.9 + r() * 2.4).toFixed(1) + " s", score: Math.round(40 + r() * 60) },
          { label: "First paint", value: (0.5 + r() * 1.2).toFixed(1) + " s", score: Math.round(60 + r() * 40) },
          { label: "Blocking time", value: Math.round(40 + r() * 500) + " ms", score: Math.round(35 + r() * 65) },
          { label: "Layout shift", value: (r() * 0.2).toFixed(3), score: Math.round(60 + r() * 40) },
          { label: "Speed index", value: (0.8 + r() * 2.5).toFixed(1) + " s", score: Math.round(50 + r() * 50) },
        ],
        issues: [
          { title: "Reduce unused JavaScript", detail: "Est savings of 310 KiB" },
          { title: "Links do not have descriptive text", detail: "4 links found" },
          { title: "Background and foreground colors do not have a sufficient contrast ratio." },
          { title: "Use efficient cache lifetimes", detail: "Est savings of 96 KiB" },
          { title: "Uses third-party cookies", detail: "3 cookies found" },
        ],
      } satisfies T.PageAudit;
    }
  }
}
