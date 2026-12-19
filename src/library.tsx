// The component library the model writes screens with. Each data panel names WHAT to show;
// the panel itself fetches live figures through Monid, so no number is ever written by the model.
import { createLibrary, defineComponent } from "@openuidev/react-lang";
import { useEffect, useState } from "react";
import { z } from "zod/v4";
import type * as T from "./lib/types";
import { Backlinks, KeywordGap, KeywordIdeas, LinkGrowth, PageAudit, Rankings, Rivals, Serp, Site, TopPages } from "./seo";
import { Chart, Logo, Panel, RangeBar, Sym, Tabs, arrow, fmt, merge, tone, useData, useDesk } from "./terminal";

const symbol = z.string().describe("Exchange ticker in capitals, e.g. NVDA");
const coinId = z.string().describe("Lowercase coin id, e.g. bitcoin, ethereum, solana");
const RANGES = ["1m", "3m", "6m", "1y", "5y"] as const;
type Range = (typeof RANGES)[number];
const range = z.string().describe("One of 1m, 3m, 6m, 1y, 5y");
const asRange = (value: string | undefined, fallback: Range): Range => ((RANGES as readonly string[]).includes(value ?? "") ? (value as Range) : fallback);

const fromAth = (c: T.CoinRow) => (c.ath ? (c.price / c.ath - 1) * 100 : 0);

function Stat({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className="stat">
      <dt>{label}</dt>
      <dd className={className}>{value}</dd>
    </div>
  );
}

const Quote = defineComponent({
  name: "Quote",
  description: "Live quote card for one stock or ETF: price, day change, range, volume, market cap, P/E. Start most single-stock screens with it.",
  props: z.object({ symbol }),
  component: function Quote({ props }) {
    const state = useData<T.Quote>("quote", { symbol: props.symbol });
    const q = state.data;
    return (
      <Panel title={props.symbol} tag={[q?.exchange, q?.session].filter(Boolean).join(" · ") || undefined} logo={<Logo kind="stock" symbol={props.symbol} />} state={state}>
        {q && (
          <div className="quote">
            <div className="hero">
              <Logo kind="stock" symbol={props.symbol} size={44} />
              <div className="grow">
                <small>{q.name}</small>
                <strong>{fmt.num(q.price)}</strong>
                <span className="ccy">USD</span>
              </div>
              <span className={"delta " + tone(q.change)}>
                {arrow(q.change)} {fmt.delta(q.change)} <b>{fmt.pct(q.changePct)}</b>
              </span>
            </div>
            <div className="ranges">
              <RangeBar label="Day" low={q.low} high={q.high} value={q.price} />
              <RangeBar label="52W" low={q.week52Low} high={q.week52High} value={q.price} />
            </div>
            <dl className="stats">
              <Stat label="Prev close" value={fmt.num(q.prevClose)} />
              <Stat label="Volume" value={fmt.big(q.volume)} />
              <Stat label="Market cap" value={fmt.big(q.marketCap, "$")} />
              <Stat label="P/E" value={fmt.num(q.pe, 1)} />
            </dl>
          </div>
        )}
      </Panel>
    );
  },
});

const PriceChart = defineComponent({
  name: "PriceChart",
  description: "Price history chart for one to four stock tickers: candles and volume for one ticker. With several tickers it rebases them to percent change, which is how to compare companies. The reader can switch the range.",
  props: z.object({ symbols: z.array(symbol).min(1).max(4), range: range.optional() }),
  component: function PriceChart({ props }) {
    const [span, setSpan] = useState<Range>(asRange(props.range, "1y"));
    // The argument can arrive half-written while the screen streams, so follow it until it settles.
    useEffect(() => setSpan(asRange(props.range, "1y")), [props.range]);
    const symbols = props.symbols.slice(0, 4);
    const states = [0, 1, 2, 3].map((i) =>
      // eslint-disable-next-line react-hooks/rules-of-hooks
      useData<T.History>("history", { symbol: symbols[i] ?? symbols[0], range: span }, i < symbols.length),
    ).slice(0, symbols.length);
    const missing = symbols.filter((_, i) => states[i].error);
    const state = merge(states);
    return (
      <Panel title={symbols.join(" vs ")} tag="Price" wide logo={symbols.map((s) => <Logo key={s} kind="stock" symbol={s} />)} state={state} actions={<Tabs label="Range" value={span} options={RANGES} onChange={setSpan} />}>
        {!!missing.length && !state.error && <p className="line">No price history came back for {missing.join(", ")}.</p>}
        <Chart kind="stock" series={states.map((s, i) => ({ name: symbols[i], points: s.data?.points ?? [] }))} />
      </Panel>
    );
  },
});

const Financials = defineComponent({
  name: "Financials",
  description: "Recent reporting periods for a company: revenue, gross profit, net income and net margin, with a revenue bar per period.",
  props: z.object({ symbol }),
  component: function Financials({ props }) {
    const state = useData<T.Financials>("financials", { symbol: props.symbol });
    const periods = state.data?.periods ?? [];
    const max = Math.max(...periods.map((p) => p.revenue ?? 0), 1);
    return (
      <Panel title={props.symbol + " financials"} tag="Statements" logo={<Logo kind="stock" symbol={props.symbol} />} state={state}>
        <table>
          <thead>
            <tr>
              <th>Period</th>
              <th className="r">Revenue</th>
              <th className="r">Gross profit</th>
              <th className="r">Net income</th>
              <th className="r">Net margin</th>
            </tr>
          </thead>
          <tbody>
            {periods.map((p) => (
              <tr key={p.label}>
                <td>{p.label}</td>
                <td className="r bar">
                  <i style={{ width: `${((p.revenue ?? 0) / max) * 100}%` }} />
                  <span>{fmt.big(p.revenue, "$")}</span>
                </td>
                <td className="r">{fmt.big(p.grossProfit, "$")}</td>
                <td className={"r " + tone(p.netIncome)}>{fmt.big(p.netIncome, "$")}</td>
                <td className="r">{p.margin === undefined ? "—" : (p.margin * 100).toFixed(1) + "%"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    );
  },
});

const Insiders = defineComponent({
  name: "Insiders",
  description: "Recent insider transactions (SEC Form 4) and disclosed trades by members of Congress for a company, filterable by buys or sells. Use for 'who is buying or selling'.",
  props: z.object({ symbol }),
  component: function Insiders({ props }) {
    const state = useData<T.Insiders>("insiders", { symbol: props.symbol });
    const [side, setSide] = useState<"all" | "buy" | "sell">("all");
    const trades = (state.data?.trades ?? []).filter((t) => side === "all" || t.side.toLowerCase() === side);
    const net = (state.data?.trades ?? []).reduce((sum, t) => sum + (t.side === "Buy" ? 1 : -1) * (t.value ?? 0), 0);
    return (
      <Panel title={props.symbol + " insiders"} tag="Form 4 · Congress" logo={<Logo kind="stock" symbol={props.symbol} />} state={state} actions={<Tabs label="Side" value={side} options={["all", "buy", "sell"] as const} onChange={setSide} />}>
        <p className="line">
          Net company-insider flow <b className={tone(net)}>{fmt.big(net, "$")}</b>
        </p>
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Insider</th>
              <th>Side</th>
              <th className="r">Shares</th>
              <th className="r">Value</th>
            </tr>
          </thead>
          <tbody>
            {trades.map((t, i) => (
              <tr key={i}>
                <td>{t.date}</td>
                <td>
                  {t.insider}
                  {t.title && <small> · {t.title}</small>}
                </td>
                <td className={t.side === "Buy" ? "up" : "down"}>{t.side}</td>
                <td className="r">{fmt.big(t.shares)}</td>
                <td className="r">{t.value !== undefined ? fmt.big(t.value, "$") : (t.band ?? "—")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    );
  },
});

const Holders = defineComponent({
  name: "Holders",
  description: "Largest institutional holders of a company with stake size and latest change in position.",
  props: z.object({ symbol }),
  component: function Holders({ props }) {
    const state = useData<T.Holders>("holders", { symbol: props.symbol });
    return (
      <Panel title={props.symbol + " holders"} tag={state.data?.institutionalPct ? state.data.institutionalPct.toFixed(1) + "% institutional" : "13F"} logo={<Logo kind="stock" symbol={props.symbol} />} state={state}>
        <table>
          <thead>
            <tr>
              <th>Institution</th>
              <th className="r">Stake</th>
              <th className="r">Value</th>
              <th className="r">Change</th>
            </tr>
          </thead>
          <tbody>
            {(state.data?.holders ?? []).map((h) => (
              <tr key={h.name}>
                <td>{h.name}</td>
                <td className="r">{h.pct === undefined ? "—" : (h.pct * 100).toFixed(2) + "%"}</td>
                <td className="r">{fmt.big(h.value, "$")}</td>
                <td className={"r " + tone(h.change)}>{fmt.pct(h.change, true)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    );
  },
});

const OptionsChain = defineComponent({
  name: "OptionsChain",
  description: "Options chain around the current price for the nearest expiry: calls and puts by strike with last price, bid, ask, volume and open interest.",
  props: z.object({ symbol }),
  component: function OptionsChain({ props }) {
    const state = useData<T.Options>("options", { symbol: props.symbol });
    const [leg, setLeg] = useState<"calls" | "puts">("calls");
    const o = state.data;
    return (
      <Panel title={props.symbol + " options"} tag={o?.expiry} logo={<Logo kind="stock" symbol={props.symbol} />} state={state} actions={<Tabs label="Leg" value={leg} options={["calls", "puts"] as const} onChange={setLeg} />}>
        <table>
          <thead>
            <tr>
              <th>Strike</th>
              <th className="r">Last</th>
              <th className="r">Bid</th>
              <th className="r">Ask</th>
              <th className="r">Volume</th>
              <th className="r">Open int.</th>
            </tr>
          </thead>
          <tbody>
            {(o?.[leg] ?? []).map((c) => {
              const itm = o?.spot !== undefined && (leg === "calls" ? c.strike < o.spot : c.strike > o.spot);
              return (
                <tr key={c.strike} className={itm ? "itm" : ""}>
                  <td>{fmt.num(c.strike)}</td>
                  <td className="r">{fmt.num(c.last)}</td>
                  <td className="r">{fmt.num(c.bid)}</td>
                  <td className="r">{fmt.num(c.ask)}</td>
                  <td className="r">{fmt.big(c.volume)}</td>
                  <td className="r">{fmt.big(c.oi)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Panel>
    );
  },
});

const News = defineComponent({
  name: "News",
  description: "Latest headlines for a ticker or a short topic such as 'semiconductors' or 'bitcoin ETF'.",
  props: z.object({ topic: z.string().describe("Ticker or 1-3 word topic") }),
  component: function News({ props }) {
    const isTicker = /^[A-Z.]{1,6}$/.test(props.topic);
    const state = useData<T.News>("news", isTicker ? { symbol: props.topic } : { query: props.topic });
    return (
      <Panel title={props.topic + " news"} tag="Headlines" logo={isTicker ? <Logo kind="stock" symbol={props.topic} /> : undefined} state={state}>
        <ul className="news">
          {(state.data?.items ?? []).map((n, i) => (
            <li key={i}>
              {n.url ? (
                <a href={n.url} target="_blank" rel="noreferrer">
                  {n.title}
                </a>
              ) : (
                n.title
              )}
              <small>{[n.source, n.time].filter(Boolean).join(" · ")}</small>
            </li>
          ))}
        </ul>
      </Panel>
    );
  },
});

const Movers = defineComponent({
  name: "Movers",
  description: "Today's market movers: Nasdaq-100 movers, top gainers, top losers and most active stocks by dollar volume. Every ticker opens its own screen. Use for 'what is moving' or a market overview.",
  props: z.object({ view: z.string().optional().describe("nasdaq100, gainers, losers or active") }),
  component: function Movers({ props }) {
    const state = useData<T.Movers>("movers", {});
    const VIEWS = ["nasdaq100", "gainers", "losers", "active"] as const;
    const [view, setView] = useState<(typeof VIEWS)[number]>((VIEWS as readonly string[]).includes(props.view ?? "") ? (props.view as (typeof VIEWS)[number]) : "nasdaq100");
    return (
      <Panel title="Market movers" tag="Today" state={state} actions={<Tabs label="View" value={view} options={VIEWS} onChange={setView} />}>
        <table>
          <tbody>
            {(state.data?.[view] ?? []).map((m) => (
              <tr key={m.symbol}>
                <td>
                  <Sym symbol={m.symbol} />
                </td>
                <td>{m.name}</td>
                <td className="r">{fmt.money(m.price)}</td>
                <td className={"r " + tone(m.changePct)}>{fmt.pct(m.changePct)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    );
  },
});

const CoinMarkets = defineComponent({
  name: "CoinMarkets",
  description: "Crypto market table ranked by market cap: price, 24h change, distance from all-time high, market cap, volume. Sortable, and every coin opens its own screen. Use for 'top coins' or a crypto overview.",
  props: z.object({ limit: z.number().min(5).max(50).optional() }),
  component: function CoinMarkets({ props }) {
    const state = useData<T.Coins>("coins", { limit: props.limit ?? 15 });
    const [sort, setSort] = useState<"rank" | "24h" | "ath" | "volume">("rank");
    const coins = [...(state.data?.coins ?? [])].sort((a, b) =>
      sort === "rank" ? (a.rank ?? 0) - (b.rank ?? 0) : sort === "24h" ? (b.change24h ?? 0) - (a.change24h ?? 0) : sort === "ath" ? fromAth(b) - fromAth(a) : (b.volume24h ?? 0) - (a.volume24h ?? 0),
    );
    return (
      <Panel title="Crypto markets" tag="By market cap" wide state={state} actions={<Tabs label="Sort" value={sort} options={["rank", "24h", "ath", "volume"] as const} onChange={setSort} />}>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Coin</th>
              <th className="r">Price</th>
              <th className="r">24h</th>
              <th className="r">From ATH</th>
              <th className="r">Market cap</th>
              <th className="r">Volume 24h</th>
            </tr>
          </thead>
          <tbody>
            {coins.map((c) => (
              <tr key={c.id}>
                <td className="muted">{c.rank}</td>
                <td>
                  <Sym kind="coin" symbol={c.symbol} command={c.name + " coin"} /> <small>{c.name}</small>
                </td>
                <td className="r">{fmt.money(c.price)}</td>
                <td className={"r " + tone(c.change24h)}>{fmt.pct(c.change24h)}</td>
                <td className="r down">{c.ath ? fmt.pct(fromAth(c)) : "—"}</td>
                <td className="r">{fmt.big(c.marketCap, "$")}</td>
                <td className="r">{fmt.big(c.volume24h, "$")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    );
  },
});

const Coin = defineComponent({
  name: "Coin",
  description: "Live card for one cryptocurrency: price, 24h change, all-time high, market cap, volume and rank.",
  props: z.object({ id: coinId }),
  component: function Coin({ props }) {
    const state = useData<T.CoinRow>("coin", { id: props.id });
    const c = state.data;
    return (
      <Panel title={c?.symbol ?? props.id} tag={c?.rank ? "Rank #" + c.rank : "Crypto"} logo={c ? <Logo kind="coin" symbol={c.symbol} /> : undefined} state={state}>
        {c && (
          <div className="quote">
            <div className="hero">
              <Logo kind="coin" symbol={c.symbol} size={44} />
              <div className="grow">
                <small>{c.name}</small>
                <strong>{fmt.num(c.price, c.price < 1 ? 4 : 2)}</strong>
                <span className="ccy">USD</span>
              </div>
              <span className={"delta " + tone(c.change24h)}>
                {arrow(c.change24h)} <b>{fmt.pct(c.change24h)}</b> 24H
              </span>
            </div>
            <dl className="stats">
              <Stat label="All-time high" value={fmt.money(c.ath)} />
              <Stat label="From ATH" value={c.ath ? fmt.pct(fromAth(c)) : "—"} className="down" />
              <Stat label="Market cap" value={fmt.big(c.marketCap, "$")} />
              <Stat label="Volume 24h" value={fmt.big(c.volume24h, "$")} />
            </dl>
          </div>
        )}
      </Panel>
    );
  },
});

const CoinChart = defineComponent({
  name: "CoinChart",
  description: "Price history line chart for one to four cryptocurrencies. Several coins are rebased to percent change for comparison.",
  props: z.object({ ids: z.array(coinId).min(1).max(4), range: range.optional() }),
  component: function CoinChart({ props }) {
    const [span, setSpan] = useState<Range>(asRange(props.range, "6m"));
    useEffect(() => setSpan(asRange(props.range, "6m")), [props.range]);
    const ids = props.ids.slice(0, 4);
    const states = [0, 1, 2, 3].map((i) =>
      // eslint-disable-next-line react-hooks/rules-of-hooks
      useData<T.History>("coin_history", { id: ids[i] ?? ids[0], range: span }, i < ids.length),
    ).slice(0, ids.length);
    const missing = ids.filter((_, i) => states[i].error);
    const state = merge(states);
    return (
      <Panel title={ids.join(" vs ")} tag="Price" wide logo={states.map((s, i) => (s.data?.symbol ? <Logo key={ids[i]} kind="coin" symbol={s.data.symbol} /> : null))} state={state} actions={<Tabs label="Range" value={span} options={RANGES} onChange={setSpan} />}>
        {!!missing.length && !state.error && <p className="line">No price history came back for {missing.join(", ")}.</p>}
        <Chart kind="coin" series={states.map((s, i) => ({ name: s.data?.symbol ?? ids[i], points: s.data?.points ?? [] }))} />
      </Panel>
    );
  },
});

const FearGreed = defineComponent({
  name: "FearGreed",
  description: "Crypto Fear & Greed index gauge with its recent trend. Use on crypto overview screens and for market-sentiment questions.",
  props: z.object({ caption: z.string().optional() }),
  component: function FearGreed() {
    const state = useData<T.FearGreed>("fear_greed", {});
    const g = state.data;
    return (
      <Panel title="Fear & Greed" tag="Crypto sentiment" state={state}>
        {g && (
          <div className="fg">
            <div className="hero">
              <div>
                <small>{g.label}</small>
                <strong className={g.value < 45 ? "down" : g.value > 55 ? "up" : ""}>{g.value}</strong>
                <span className="ccy">/ 100</span>
              </div>
            </div>
            <div>
              <div className="gauge" role="img" aria-label={`Index ${g.value} of 100, ${g.label}`}>
                <i style={{ left: `${g.value}%` }} />
              </div>
              <div className="axis muted">
                <span>Extreme fear</span>
                <span>Extreme greed</span>
              </div>
            </div>
            {g.history.length > 2 && (
              <div>
                <svg className="spark" viewBox="0 0 300 48" preserveAspectRatio="none" role="img" aria-label={`Index over the last ${g.history.length} days`}>
                  <polyline fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" points={g.history.map((p, i) => `${(i / (g.history.length - 1)) * 300},${46 - (p.c / 100) * 44}`).join(" ")} />
                </svg>
                <div className="axis muted">
                  <span>
                    {g.history.length} days ago: {g.history[0].c}
                  </span>
                  <span>Today: {g.value}</span>
                </div>
              </div>
            )}
          </div>
        )}
      </Panel>
    );
  },
});

const Odds = defineComponent({
  name: "Odds",
  description: "Prediction-market odds from Polymarket for an event, e.g. 'Fed rate cut' or 'bitcoin 150k'. Shows the implied probability of YES for each matching market.",
  props: z.object({ query: z.string().describe("2-4 word event search") }),
  component: function Odds({ props }) {
    const state = useData<T.Odds>("odds", { query: props.query });
    return (
      <Panel title={"Odds: " + props.query} tag="Prediction markets" state={state}>
        {state.data && !state.data.markets.length && <p className="fault">No open market matched. Try fewer words.</p>}
        <ul className="odds">
          {(state.data?.markets ?? []).map((m, i) => (
            <li key={i}>
              <div>
                {m.url ? (
                  <a href={m.url} target="_blank" rel="noreferrer">
                    {m.question}
                  </a>
                ) : (
                  m.question
                )}
                <small>
                  {m.venue}
                  {m.volume ? " · " + fmt.big(m.volume, "$") + " traded" : ""}
                </small>
              </div>
              <div className="prob">
                <i style={{ width: `${(m.yes ?? 0) * 100}%` }} />
                <b>{m.yes === undefined ? "—" : m.yes > 0.99 ? ">99%" : m.yes < 0.01 ? "<1%" : Math.round(m.yes * 100) + "%"}</b>
              </div>
            </li>
          ))}
        </ul>
      </Panel>
    );
  },
});

const ToolShelf = defineComponent({
  name: "ToolShelf",
  description: "Live search of Monid's tool catalogue for data this terminal has no panel for (e.g. 'patent filings', 'app store rankings', 'flight prices'). Shows matching tools with the price of one call. Use whenever the request is outside stocks, crypto, news, prediction markets and website search (SEO) research.",
  props: z.object({ need: z.string().describe("Plain 2-5 word description of the data needed") }),
  component: function ToolShelf({ props }) {
    const state = useData<T.Catalog>("discover", { query: props.need });
    return (
      <Panel title={"Tools for: " + props.need} tag="Monid catalogue · free search" wide state={state}>
        <ul className="shelf">
          {(state.data?.tools ?? []).map((t) => (
            <li key={t.provider + t.endpoint}>
              <div>
                <b>{t.name}</b>
                <small>
                  {t.provider} <code>{t.endpoint}</code>
                </small>
                <p>{t.description}</p>
              </div>
              <span className="price">{t.price}</span>
            </li>
          ))}
        </ul>
        {state.data && !state.data.tools.length && <p className="fault">No tool matched. Try different words.</p>}
      </Panel>
    );
  },
});

const Brief = defineComponent({
  name: "Brief",
  description: "One or two plain sentences framing what the screen shows. Never put a price, percentage or any other figure here: figures come only from the data panels.",
  props: z.object({ text: z.string() }),
  component: ({ props }) => <p className="brief">{props.text.replace(/[$€£]?\d[\d,.]*%?/g, "").slice(0, 320)}</p>,
});

const Lead = defineComponent({
  name: "Lead",
  description: "A tappable next step. command is what the terminal runs when tapped, written like a user request, e.g. 'compare NVDA and AMD' or 'TSLA insider trades'.",
  props: z.object({ label: z.string(), command: z.string() }),
  component: function Lead({ props }) {
    const { run, busy } = useDesk();
    return (
      <button className="lead" disabled={busy} onClick={() => run(props.command)}>
        <span aria-hidden>&gt;</span> {props.label}
      </button>
    );
  },
});

const panel = z.union([Quote.ref, PriceChart.ref, Financials.ref, Insiders.ref, Holders.ref, OptionsChain.ref, News.ref, Movers.ref, CoinMarkets.ref, Coin.ref, CoinChart.ref, FearGreed.ref, Odds.ref, Site.ref, LinkGrowth.ref, Rankings.ref, Rivals.ref, TopPages.ref, Backlinks.ref, KeywordIdeas.ref, KeywordGap.ref, Serp.ref, PageAudit.ref, ToolShelf.ref, Brief.ref]);

const Screen = defineComponent({
  name: "Screen",
  description: "One terminal screen. panels are laid out on a grid in the order given; leads are the tappable next steps shown under them.",
  props: z.object({
    title: z.string().describe("Short screen title, e.g. 'NVDA', 'Crypto overview' or 'stripe.com'"),
    panels: z.array(panel),
    leads: z.array(Lead.ref).optional(),
  }),
  component: function Screen({ props, renderNode }) {
    return (
      <article className="screen">
        <h2>
          {props.title}
          <small>{(props.panels ?? []).length} panels · composed in OpenUI Lang</small>
        </h2>
        <div className="grid">{renderNode(props.panels)}</div>
        {!!props.leads?.length && <nav className="leads">{renderNode(props.leads)}</nav>}
      </article>
    );
  },
});

export const library = createLibrary({
  root: "Screen",
  components: [Screen, Quote, PriceChart, Financials, Insiders, Holders, OptionsChain, News, Movers, CoinMarkets, Coin, CoinChart, FearGreed, Odds, Site, LinkGrowth, Rankings, Rivals, TopPages, Backlinks, KeywordIdeas, KeywordGap, Serp, PageAudit, ToolShelf, Brief, Lead],
});
