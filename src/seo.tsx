// The SEO desk: panels for a website's search standing, its links, keyword research, live results and page audits.
// As everywhere in the terminal, the model names the domain or keyword and the panel fetches the figures through Monid.
import { defineComponent } from "@openuidev/react-lang";
import { useState, type ReactNode } from "react";
import { z } from "zod/v4";
import type * as T from "./lib/types";
import { Chart, Logo, Panel, Sym, Tabs, fmt, merge, useData, useDesk } from "./terminal";

const domain = z.string().describe("Bare website domain in lowercase, e.g. stripe.com");
/** "https://www.Stripe.com/pricing" -> "stripe.com", so the same site always makes the same call. */
const bare = (value: string | undefined) => String(value ?? "").trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/^www\./, "").split(/[/?#\s]/)[0];

const INTENT: Record<string, string> = { informational: "INFO", commercial: "COMPARE", navigational: "BRAND", transactional: "BUY" };

/** Keyword difficulty, 0-100: how strong the pages already ranking are. */
function Difficulty({ value }: { value?: number }) {
  if (value === undefined) return <span className="muted">—</span>;
  return <span className={"kd " + (value < 30 ? "easy" : value < 60 ? "mid" : "hard")}>{value}</span>;
}

/** A Google position, with how far it moved since the previous check. */
function Position({ value, previous }: { value?: number; previous?: number }) {
  if (value === undefined) return <span className="muted">—</span>;
  const moved = previous === undefined ? 0 : previous - value;
  return (
    <span className="pos">
      <b>{value}</b>
      {moved !== 0 && <small className={moved > 0 ? "up" : "down"}>{(moved > 0 ? "▲" : "▼") + Math.abs(moved)}</small>}
    </span>
  );
}

function Trend({ values }: { values?: number[] }) {
  if (!values || values.length < 3) return <span className="muted">—</span>;
  const max = Math.max(...values, 1);
  return (
    <svg className="trend" viewBox="0 0 60 16" preserveAspectRatio="none" role="img" aria-label={`Search volume over ${values.length} months`}>
      <polyline fill="none" stroke="currentColor" strokeWidth="1.4" vectorEffect="non-scaling-stroke" points={values.map((v, i) => `${(i / (values.length - 1)) * 60},${15 - (v / max) * 14}`).join(" ")} />
    </svg>
  );
}

/** A 0-100 score drawn as a ring: green from 90, yellow from 50, red below. */
function Ring({ score, label }: { score?: number; label: string }) {
  const value = Math.max(0, Math.min(100, score ?? 0));
  const length = 2 * Math.PI * 26;
  return (
    <div className={"ring " + (score === undefined ? "" : value >= 90 ? "good" : value >= 50 ? "mid" : "poor")}>
      <svg viewBox="0 0 64 64" role="img" aria-label={`${label}: ${score ?? "no score"} of 100`}>
        <circle cx="32" cy="32" r="26" className="rail" />
        <circle cx="32" cy="32" r="26" className="arc" strokeDasharray={`${(value / 100) * length} ${length}`} transform="rotate(-90 32 32)" />
        <text x="32" y="38" textAnchor="middle">
          {score ?? "—"}
        </text>
      </svg>
      <span>{label}</span>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="stat">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

const share = (value: number | undefined, max: number) => `${Math.max(0, Math.min(100, ((value ?? 0) / (max || 1)) * 100))}%`;

export const Site = defineComponent({
  name: "Site",
  description: "Search overview of one website: Domain Rating, estimated monthly Google traffic and its ad value, ranking keywords with their spread across positions, backlinks and referring domains. Start every single-website screen with it.",
  props: z.object({ domain }),
  component: function Site({ props }) {
    const target = bare(props.domain);
    const state = useData<T.Site>("site", { domain: target });
    const s = state.data;
    const total = (s?.positions ?? []).reduce((sum, p) => sum + p.count, 0);
    return (
      <Panel title={target} tag="Site overview · Google US" wide logo={<Logo kind="site" symbol={target} />} state={state}>
        {s && (
          <div className="site">
            <div className="quote">
              <div className="hero">
                <Logo kind="site" symbol={target} size={44} />
                <div className="grow">
                  <small>Domain Rating</small>
                  <strong>{s.rating ?? "—"}</strong>
                  <span className="ccy">/ 100</span>
                </div>
                {s.globalRank !== undefined && <span className="delta">#{s.globalRank.toLocaleString("en-US")} worldwide</span>}
              </div>
              <dl className="stats">
                <Stat label="Search visits / mo" value={fmt.big(s.traffic)} />
                <Stat label="Traffic value" value={fmt.big(s.trafficValue, "$")} />
                <Stat label="Keywords" value={fmt.big(s.keywords)} />
                <Stat label="Referring domains" value={fmt.big(s.referringDomains)} />
                <Stat label="Backlinks" value={fmt.big(s.backlinks)} />
                <Stat label="Broken backlinks" value={fmt.big(s.brokenBacklinks)} />
                <Stat label="Link spam score" value={s.spamScore === undefined ? "—" : s.spamScore + " / 100"} />
              </dl>
            </div>
            {total > 0 && (
              <div className="spread">
                <div className="k">
                  <span>Keywords by Google position</span>
                  <span>
                    <b className="up">+{fmt.big(s.newKeywords)}</b> new · <b className="up">{fmt.big(s.upKeywords)}</b> up · <b className="down">{fmt.big(s.downKeywords)}</b> down ·{" "}
                    <b className="down">{fmt.big(s.lostKeywords)}</b> lost
                  </span>
                </div>
                <div className="bands" role="img" aria-label={s.positions.map((p) => `positions ${p.label}: ${p.count}`).join(", ")}>
                  {s.positions.map((p, i) => (
                    <i key={p.label} className={"b" + i} style={{ flexGrow: Math.max(p.count, total * 0.012) }} />
                  ))}
                </div>
                <ul>
                  {s.positions.map((p, i) => (
                    <li key={p.label}>
                      <i className={"b" + i} />
                      {p.label} <b>{fmt.big(p.count)}</b>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Panel>
    );
  },
});

export const LinkGrowth = defineComponent({
  name: "LinkGrowth",
  description: "Chart of how many domains link to a website, month by month over two years. With two to four domains it rebases them to percent change, which is how to compare sites' link growth.",
  props: z.object({ domains: z.array(domain).min(1).max(4) }),
  component: function LinkGrowth({ props }) {
    const domains = props.domains.slice(0, 4).map(bare);
    const states = [0, 1, 2, 3].map((i) =>
      // eslint-disable-next-line react-hooks/rules-of-hooks
      useData<T.History>("link_history", { domain: domains[i] ?? domains[0] }, i < domains.length),
    ).slice(0, domains.length);
    const missing = domains.filter((_, i) => states[i].error);
    const state = merge(states);
    return (
      <Panel title={domains.join(" vs ")} tag="Referring domains · 24 months" wide logo={domains.map((d) => <Logo key={d} kind="site" symbol={d} />)} state={state}>
        {!!missing.length && !state.error && <p className="line">No link history came back for {missing.join(", ")}.</p>}
        <Chart kind="site" unit="domains" height={220} series={states.map((s, i) => ({ name: domains[i], points: s.data?.points ?? [] }))} />
      </Panel>
    );
  },
});

export const Rankings = defineComponent({
  name: "Rankings",
  description: "The keywords a website ranks for in Google, by the traffic they bring: position and its latest move, monthly searches, difficulty, intent and the ranking page.",
  props: z.object({ domain }),
  component: function Rankings({ props }) {
    const target = bare(props.domain);
    const state = useData<T.SiteKeywords>("site_keywords", { domain: target });
    const [sort, setSort] = useState<"traffic" | "volume" | "position">("traffic");
    const rows = [...(state.data?.rows ?? [])].sort((a, b) => (sort === "traffic" ? (b.traffic ?? 0) - (a.traffic ?? 0) : sort === "volume" ? (b.volume ?? 0) - (a.volume ?? 0) : (a.position ?? 999) - (b.position ?? 999)));
    const max = Math.max(...rows.map((r) => r.traffic ?? 0), 1);
    return (
      <Panel
        title={target + " keywords"}
        tag={state.data?.total ? fmt.big(state.data.total) + " ranking" : "Organic"}
        wide
        logo={<Logo kind="site" symbol={target} />}
        state={state}
        actions={<Tabs label="Sort" value={sort} options={["traffic", "volume", "position"] as const} onChange={setSort} />}
      >
        {state.data && !rows.length && <p className="fault">No ranking keywords are held for this site.</p>}
        <table>
          <thead>
            <tr>
              <th>Keyword</th>
              <th className="r">Pos</th>
              <th className="r">Searches / mo</th>
              <th className="r">Visits / mo</th>
              <th className="r">Difficulty</th>
              <th className="intent">Intent</th>
              <th className="path">Page</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.keyword}>
                <td>
                  <Query text={r.keyword} />
                </td>
                <td className="r">
                  <Position value={r.position} previous={r.previous} />
                </td>
                <td className="r">{fmt.big(r.volume)}</td>
                <td className="r bar">
                  <i style={{ width: share(r.traffic, max) }} />
                  <span>{fmt.big(r.traffic)}</span>
                </td>
                <td className="r">
                  <Difficulty value={r.difficulty} />
                </td>
                <td className="intent">{INTENT[r.intent ?? ""] ?? "—"}</td>
                <td className="path">
                  {r.url ? (
                    <a href={r.url.startsWith("http") ? r.url : "https://" + target + r.url} target="_blank" rel="noreferrer" title={r.url}>
                      {r.url.replace(/^https?:\/\/[^/]+/, "") || "/"}
                    </a>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    );
  },
});

/** A keyword that opens its own research screen. */
function Query({ text }: { text: string }) {
  const { run, busy } = useDesk();
  return (
    <button className="kw" disabled={busy} onClick={() => run("who ranks for " + text)} title={"Research “" + text + "”"}>
      {text}
    </button>
  );
}

export const Rivals = defineComponent({
  name: "Rivals",
  description: "A website's organic search competitors: the sites that rank for the most of the same keywords, with their average position and estimated traffic. Every rival opens its own screen.",
  props: z.object({ domain }),
  component: function Rivals({ props }) {
    const target = bare(props.domain);
    const state = useData<T.Rivals>("site_rivals", { domain: target });
    const rows = state.data?.rows ?? [];
    const max = Math.max(...rows.map((r) => r.shared ?? 0), 1);
    return (
      <Panel title={target + " rivals"} tag="Shared keywords" logo={<Logo kind="site" symbol={target} />} state={state}>
        {state.data && !rows.length && <p className="fault">No competing sites were found.</p>}
        <table>
          <thead>
            <tr>
              <th>Site</th>
              <th className="r">Shared keywords</th>
              <th className="r">Avg pos</th>
              <th className="r">Visits / mo</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.domain}>
                <td>
                  <Sym kind="site" symbol={r.domain} />
                </td>
                <td className="r bar">
                  <i style={{ width: share(r.shared, max) }} />
                  <span>{fmt.big(r.shared)}</span>
                </td>
                <td className="r">{r.avgPosition === undefined ? "—" : r.avgPosition.toFixed(1)}</td>
                <td className="r">{fmt.big(r.traffic)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    );
  },
});

export const TopPages = defineComponent({
  name: "TopPages",
  description: "A website's pages that bring the most Google traffic, with how many keywords each ranks for.",
  props: z.object({ domain }),
  component: function TopPages({ props }) {
    const target = bare(props.domain);
    const state = useData<T.SitePages>("site_pages", { domain: target });
    const rows = state.data?.rows ?? [];
    const max = Math.max(...rows.map((r) => r.traffic ?? 0), 1);
    return (
      <Panel title={target + " top pages"} tag={state.data?.total ? fmt.big(state.data.total) + " pages ranking" : "By traffic"} logo={<Logo kind="site" symbol={target} />} state={state}>
        {state.data && !rows.length && <p className="fault">No ranking pages are held for this site.</p>}
        <table>
          <thead>
            <tr>
              <th>Page</th>
              <th className="r">Visits / mo</th>
              <th className="r">Keywords</th>
              <th className="r">In top 3</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.url}>
                <td className="path">
                  <a href={r.url} target="_blank" rel="noreferrer" title={r.url}>
                    {r.url.replace(/^https?:\/\//, "").replace(/^www\./, "")}
                  </a>
                </td>
                <td className="r bar">
                  <i style={{ width: share(r.traffic, max) }} />
                  <span>{fmt.big(r.traffic)}</span>
                </td>
                <td className="r">{fmt.big(r.keywords)}</td>
                <td className="r">{fmt.big(r.top3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    );
  },
});

export const Backlinks = defineComponent({
  name: "Backlinks",
  description: "The strongest domains linking to a website: each one's authority rank, how many links it sends, its spam score and when the first link was seen. Use for backlink and link-building questions.",
  props: z.object({ domain }),
  component: function Backlinks({ props }) {
    const target = bare(props.domain);
    const state = useData<T.SiteLinks>("site_links", { domain: target });
    const rows = state.data?.rows ?? [];
    return (
      <Panel title={target + " backlinks"} tag={state.data?.total ? fmt.big(state.data.total) + " referring domains" : "Referring domains"} logo={<Logo kind="site" symbol={target} />} state={state}>
        {state.data && !rows.length && <p className="fault">No referring domains are held for this site.</p>}
        <table>
          <thead>
            <tr>
              <th>Linking site</th>
              <th className="r">Authority</th>
              <th className="r">Links</th>
              <th className="r">Spam</th>
              <th className="r">First seen</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.domain}>
                <td>
                  <Sym kind="site" symbol={r.domain} />
                </td>
                <td className="r bar">
                  <i style={{ width: share(r.rank, 100) }} />
                  <span>{r.rank ?? "—"}</span>
                </td>
                <td className="r">{fmt.big(r.backlinks)}</td>
                <td className={"r " + ((r.spam ?? 0) >= 30 ? "down" : "")}>{r.spam ?? "—"}</td>
                <td className="r muted">{r.firstSeen ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    );
  },
});

export const KeywordIdeas = defineComponent({
  name: "KeywordIdeas",
  description: "Keyword research for a seed phrase: related searches people type, each with monthly volume and its 12-month trend, difficulty, cost per click and intent. Use for 'keyword ideas', 'what to write about' and content planning.",
  props: z.object({ keyword: z.string().describe("Seed phrase of 1-4 words, e.g. 'project management software'") }),
  component: function KeywordIdeas({ props }) {
    const state = useData<T.KeywordIdeas>("keyword_ideas", { keyword: props.keyword.trim().toLowerCase() });
    const [sort, setSort] = useState<"volume" | "easiest" | "cpc">("volume");
    const rows = [...(state.data?.rows ?? [])].sort((a, b) => (sort === "volume" ? (b.volume ?? 0) - (a.volume ?? 0) : sort === "easiest" ? (a.difficulty ?? 101) - (b.difficulty ?? 101) : (b.cpc ?? 0) - (a.cpc ?? 0)));
    const max = Math.max(...rows.map((r) => r.volume ?? 0), 1);
    return (
      <Panel
        title={"Keywords: " + props.keyword}
        tag={state.data?.total ? fmt.big(state.data.total) + " ideas · Google US" : "Google US"}
        wide
        state={state}
        actions={<Tabs label="Sort" value={sort} options={["volume", "easiest", "cpc"] as const} onChange={setSort} />}
      >
        {state.data && !rows.length && <p className="fault">No keyword ideas came back. Try a shorter phrase.</p>}
        <table>
          <thead>
            <tr>
              <th>Keyword</th>
              <th className="r">Searches / mo</th>
              <th className="path">12 months</th>
              <th className="r">Difficulty</th>
              <th className="r">Cost / click</th>
              <th className="intent">Intent</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.keyword}>
                <td>
                  <Query text={r.keyword} />
                </td>
                <td className="r bar">
                  <i style={{ width: share(r.volume, max) }} />
                  <span>{fmt.big(r.volume)}</span>
                </td>
                <td className="path">
                  <Trend values={r.trend} />
                </td>
                <td className="r">
                  <Difficulty value={r.difficulty} />
                </td>
                <td className="r">{r.cpc === undefined ? "—" : "$" + r.cpc.toFixed(2)}</td>
                <td className="intent">{INTENT[r.intent ?? ""] ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    );
  },
});

export const KeywordGap = defineComponent({
  name: "KeywordGap",
  description: "Keywords two websites both rank for, with each site's Google position side by side and the better one marked. Use when comparing two sites.",
  props: z.object({ a: domain, b: domain }),
  component: function KeywordGap({ props }) {
    const a = bare(props.a);
    const b = bare(props.b);
    const state = useData<T.KeywordGap>("keyword_gap", { a, b });
    const rows = state.data?.rows ?? [];
    const ahead = rows.filter((r) => (r.positionA ?? 999) < (r.positionB ?? 999)).length;
    return (
      <Panel title={`${a} vs ${b}`} tag={state.data?.total ? fmt.big(state.data.total) + " shared keywords" : "Keyword gap"} wide logo={[<Logo key="a" kind="site" symbol={a} />, <Logo key="b" kind="site" symbol={b} />]} state={state}>
        {state.data && !rows.length && <p className="fault">These sites share no ranking keywords in the data.</p>}
        {!!rows.length && (
          <p className="line">
            Of the {rows.length} most-searched shared keywords, <b>{a}</b> ranks higher on <b>{ahead}</b> and <b>{b}</b> on <b>{rows.length - ahead}</b>.
          </p>
        )}
        <table>
          <thead>
            <tr>
              <th>Keyword</th>
              <th className="r">Searches / mo</th>
              <th className="r">Difficulty</th>
              <th className="r">{a}</th>
              <th className="r">{b}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const first = (r.positionA ?? 999) < (r.positionB ?? 999);
              return (
                <tr key={r.keyword}>
                  <td>
                    <Query text={r.keyword} />
                  </td>
                  <td className="r">{fmt.big(r.volume)}</td>
                  <td className="r">
                    <Difficulty value={r.difficulty} />
                  </td>
                  <td className={"r " + (first ? "win" : "muted")}>{r.positionA ?? "—"}</td>
                  <td className={"r " + (first ? "muted" : "win")}>{r.positionB ?? "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Panel>
    );
  },
});

export const Serp = defineComponent({
  name: "Serp",
  description: "The live first page of Google for a search: the top ten results in order, plus which extras Google shows (AI Overview, People also ask and so on). Every result's site opens its own screen. Use for 'who ranks for X'.",
  props: z.object({ keyword: z.string().describe("The search exactly as someone would type it") }),
  component: function Serp({ props }) {
    const state = useData<T.Serp>("serp", { keyword: props.keyword.trim() });
    const s = state.data;
    return (
      <Panel title={"Google: " + props.keyword} tag={s?.checked ? "Live · " + s.checked.slice(11) + " UTC" : "Live results"} state={state}>
        {s && !!s.features.length && (
          <p className="chips">
            {s.features.map((f) => (
              <span key={f} className={f === "AI Overview" ? "hot" : ""}>
                {f}
              </span>
            ))}
          </p>
        )}
        {s && !s.results.length && <p className="fault">Google returned no organic results for this search.</p>}
        <ol className="serp">
          {(s?.results ?? []).map((r) => (
            <li key={r.position + r.host}>
              <b>{r.position}</b>
              <div>
                {r.url ? (
                  <a href={r.url} target="_blank" rel="noreferrer">
                    {r.title}
                  </a>
                ) : (
                  r.title
                )}
                <small>{/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(r.host) ? <Sym kind="site" symbol={r.host} /> : r.host}</small>
              </div>
            </li>
          ))}
        </ol>
      </Panel>
    );
  },
});

export const PageAudit = defineComponent({
  name: "PageAudit",
  description: "A Lighthouse audit of one web page, run now: scores for performance, accessibility, best practices and SEO, the loading metrics, and the main problems found. Use for 'audit', 'page speed' or 'site health'.",
  props: z.object({ url: z.string().describe("Page address, e.g. stripe.com/pricing") }),
  component: function PageAudit({ props }) {
    const address = props.url.trim().replace(/^https?:\/\//i, "");
    const state = useData<T.PageAudit>("page_audit", { url: address });
    const a = state.data;
    return (
      <Panel title={"Audit: " + address.replace(/\/$/, "")} tag="Lighthouse · run now" logo={<Logo kind="site" symbol={bare(address)} />} state={state}>
        {a && (
          <div className="audit">
            <div className="rings">
              {a.scores.map((s) => (
                <Ring key={s.label} score={s.score} label={s.label} />
              ))}
            </div>
            <dl className="stats">
              {a.metrics.map((m) => (
                <div className="stat" key={m.label}>
                  <dt>{m.label}</dt>
                  <dd className={m.score === undefined ? "" : m.score >= 90 ? "up" : m.score >= 50 ? "warn" : "down"}>{m.value}</dd>
                </div>
              ))}
            </dl>
            {!!a.issues.length && (
              <ul className="issues">
                {a.issues.map((issue) => (
                  <li key={issue.title}>
                    <span>{issue.title}</span>
                    {issue.detail && <small>{issue.detail}</small>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Panel>
    );
  },
});
