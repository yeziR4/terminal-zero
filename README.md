# Terminal Zero

**We killed the Bloomberg Terminal and Semrush.** Type a ticker, a coin, a domain or a question and get a working screen. For markets: quotes, charts, financials, insider and Congress trades, holders, options, crypto and prediction-market odds. For websites: authority, search traffic, ranking keywords, rivals, backlinks, keyword research, the live Google page and page audits. Every figure comes from a [Monid](https://monid.ai) tool call billed by the call, and the running cost sits in the corner of the screen next to the seat prices it replaces.

**Try it:** [terminal-zero-desk.netlify.app](https://terminal-zero-desk.netlify.app). Add `?sample` to the address to explore on sample data.

Built for [Burn The Chat](https://www.burnthechat.com/), the OpenUI buildathon. Application track, Best Use of Monid.

| | Bloomberg Terminal | Semrush | Terminal Zero |
|---|---|---|---|
| Price | about $2,665 a month per seat (reported; $31,980 a year) | from $139.95 a month (published entry plan) | about $0.06 for a full stock screen, about $0.10 for a full site report, about $0.01 for a crypto screen |
| You pay for | the seat | the plan | the calls you make |

## What it does

There is no chat window. The command bar takes a request and the answer is a screen.

| You type | You get |
|---|---|
| `NVDA` | quote, candles with volume, quarterly financials, insider and Congress trades, news |
| `compare NVDA, AMD and INTC` | one chart rebased to percent change, a quote card per company |
| `who holds NVDA, and show the options chain` | top institutional holders, near-the-money calls and puts |
| `crypto overview` | top coins by market cap, Fear & Greed with its 30-day trend |
| `bitcoin vs ethereum vs solana` | three coins on one rebased chart |
| `what is moving today, and the odds of a Fed rate cut` | Nasdaq-100 movers, Polymarket odds |
| `stripe.com` | Domain Rating, search traffic and its value, keywords by Google position, two years of link growth, top keywords, rivals, top pages |
| `compare notion.so and coda.io` | both sites' link growth on one chart, the keywords they both rank for side by side, a card per site |
| `keyword ideas for invoice software` | related searches with volume, 12-month trend, difficulty and cost per click, plus today's first page of Google |
| `who links to stripe.com` | the strongest referring domains with authority, link counts and spam scores |
| `audit linear.app` | a Lighthouse run: four scores, loading metrics, what to fix |
| `app store rankings for trading apps` | a live search of Monid's catalogue for a tool that covers it, with prices |

Tickers, coins, rival sites, linking sites and keywords inside the tables are clickable and open their own screen. Each screen ends with a few leads to the next one. Open screens stay as tabs.

## How OpenUI does the work

The model writes OpenUI Lang, not prose and not JSON. The program names which panels to draw and with which tickers, coin ids, domains or keywords:

```
root = Screen("NVDA", [q, chart, fin, ins, news], [l1, l2])
q = Quote("NVDA")
chart = PriceChart(["NVDA"], "1y")
fin = Financials("NVDA")
ins = Insiders("NVDA")
news = News("NVDA")
l1 = Lead("Compare with AMD", "compare NVDA and AMD")
l2 = Lead("Who holds it", "who holds NVDA")
```

- `src/library.tsx` and `src/seo.tsx` define a custom 27-component library with `defineComponent` and `createLibrary` from `@openuidev/react-lang`.
- `openui generate` turns that library into a spec, and `generateSystemPrompt` from `@openuidev/lang-core` builds the system prompt from it (`src/app/api/screen/route.ts`).
- The browser streams the program into `<Renderer>`, so the screen assembles as the model writes it. The rail on the right shows the program itself, line by line, as it arrives.

**The model never sees or writes a number.** It only chooses panels. Each panel then fetches its own data from `/api/data/[tool]`, so a figure on screen cannot be a model invention. The prompt forbids figures and the `Brief` component strips digits as a backstop.

## How Monid does the work

Every data panel maps to one Monid endpoint, called through `POST /v1/run` with a per-call cost cap. Prices are what Monid billed on 18 December 2026.

| Panel | Monid provider and endpoint | Price per call |
|---|---|---|
| Quote | `nasdaq /get_stock_quote` + `stockanalysis /get_stock_statistics` | $0.01 + $0.01 |
| Price chart | `nasdaq /get_stock_historical_quotes` | $0.01 |
| Financials | `nasdaq /get_stock_financials` | $0.01 |
| Insiders and Congress trades | `marketbeat /get_insider_trades` | $0.01 |
| Holders | `nasdaq /get_stock_institutional_holdings` | $0.01 |
| Options chain | `nasdaq /get_stock_option_chain` | $0.01 |
| News | `nasdaq /get_stock_news` for a ticker, `litescrape /google/news` for a topic | $0.01 / $0.00015 |
| Movers | `nasdaq /get_market_movers` | $0.01 |
| Coin markets, coin card | `crawl4ai /coingecko/markets` | $0.00099 |
| Coin chart | `defillama /coins/chart/{coins}` | $0.0003 |
| Fear & Greed | `surf /market/fear-greed` | $0.012 |
| Odds | `blockrun.ai /api/v1/pm/polymarket/markets` | $0.0085 |
| Site overview | `ahrefs /site-explorer/domain-rating` + `dataforseo /labs/domain-rank-overview` + `dataforseo /backlinks/summary` | $0.0013 + $0.012 + $0.024 |
| Link growth | `dataforseo /backlinks/history` | $0.025 per site |
| Rankings | `dataforseo /labs/ranked-keywords` | $0.014 |
| Rivals | `dataforseo /labs/competitors-domain` | $0.013 |
| Top pages | `dataforseo /labs/relevant-pages` | $0.013 |
| Backlinks | `dataforseo /backlinks/referring-domains` | $0.025 |
| Keyword ideas | `dataforseo /labs/keyword-suggestions` | $0.014 |
| Keyword gap | `dataforseo /labs/domain-intersection` | $0.014 |
| Google results | `dataforseo /serp/google-organic` | $0.002 |
| Page audit | `dataforseo /onpage/lighthouse` | $0.005 |
| Tool shelf | Monid's public catalogue search | free |

That is 26 paid endpoints from 10 providers. The SEO figures describe Google in the United States, in English.

- **Look:** the palette and type follow Monid's own site (near-black, white ink, its electric blue, JetBrains Mono and Outfit). Stock, coin and site logos are decoration loaded straight by the browser from public hosts (Parqet for tickers, CoinCap for coins, Google's favicon service for websites); when one is missing a lettered tile or a plain globe stands in. No figure comes from them.
- **Calls in view:** while a panel waits it lists the Monid endpoint it is calling, the list price and a running clock. When it lands, a line under the panel shows the amount Monid billed and how long the call took.
- **Receipts:** the rail on the right logs every call in the session, and the status bar keeps the running total beside the seat prices it replaces.
- **Caching:** repeat calls inside five minutes are free and marked as cached. Daily closes, statements, filings, rankings and link counts are held for an hour.
- **Runtime discovery:** when a request needs data no panel covers, the `ToolShelf` panel searches Monid's catalogue live and shows the matching tools with their prices.
- **Adapters:** `src/lib/adapters.ts` and `src/lib/seo.ts` map each provider's payload into one normalised shape per panel (`src/lib/types.ts`), so a provider can be swapped without touching the interface.

## Run it

Needs Node 20 or newer.

```bash
npm install
cp .env.example .env.local   # then fill in the keys
npm run dev                  # http://localhost:3210
```

| Variable | Purpose |
|---|---|
| `MONID_API_KEY` | Live data. Without it every panel shows labelled sample data. |
| `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL` | Any OpenAI-compatible endpoint for composing screens. |
| `GROQ_API_KEY` | Used when `LLM_API_KEY` is not set, with `openai/gpt-oss-120b`. |

Both keys stay on the server. `npm run build` and `npm run typecheck` both pass.

Add `?sample` to the address (`http://localhost:3210/?sample`) to run every panel on labelled sample data without spending credit, or `?sample=slow` to rehearse with realistic waits.

## Hosting it publicly

The repository carries a `netlify.toml`, and any host that runs Next.js works. A public copy spends the owner's Monid credit, so two optional variables put a lid on it:

| Variable | Effect |
|---|---|
| `MONID_FLOOR` | Once the Monid balance falls to this many dollars, the deployment stops paying and serves labelled sample data. |
| `RATE_LIMIT` | Live data calls one visitor may make in ten minutes. Screens are limited to half that number. Cached and sample calls do not count. |

The visitor limit is counted in memory, so on serverless hosting it is a brake on bursts and not an exact meter. The floor is checked against the real balance and is the hard stop. Paid routes also refuse requests that do not come from the app's own pages.

## What it does not replace

- **Real-time feeds.** Quotes are as fresh as the provider's page, and repeat views are cached for five minutes.
- **Bonds, FX, commodities and macro data.** Monid's catalogue had no tools for them when this was built.
- **Bloomberg chat, order entry and analytics.** This covers the equity-research and crypto data screens.
- **Semrush's tracking and crawling.** This covers site, keyword, backlink and competitor research plus single-page audits. It does not track your own keywords day by day, crawl a whole site, or manage ads and content.
- **Measured traffic.** Search visits are estimates modelled from rankings and search volume, as they are in any SEO suite, and they describe Google US only.
- **Speed on stocks.** The stock providers take five to ten seconds a call, so a stock screen fills in over about ten seconds. Crypto screens are much faster.

The terminal shows data. It gives no buy or sell recommendations.

## Layout

```
src/
  library.tsx              OpenUI component library: the screen, the market panels
  seo.tsx                  the SEO panels
  terminal.tsx             panel frame, data hook, candle chart, formatting
  app/page.tsx             command line, tape, screen tabs, program and call rail, status bar
  app/api/screen/route.ts  streams OpenUI Lang from the model
  app/api/data/[tool]/     one route for every panel's data
  lib/monid.ts             Monid client: run, poll, cache, receipts, catalogue search
  lib/guard.ts             spend limits for a public deployment
  lib/adapters.ts          provider payload -> normalised panel data (markets)
  lib/seo.ts               the same for the SEO desk
  lib/routes.ts            which Monid endpoint each panel calls, and its list price
  lib/prompt.ts            composition rules and examples
  lib/sample.ts            labelled sample data for running without a key
```
