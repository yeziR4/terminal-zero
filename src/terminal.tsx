// Shared client runtime for the panels: the desk context, the data hook, formatters, the panel frame and the chart.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { fetchThroughHost } from "./lib/retry";
import { routesFor, type Route } from "./lib/routes";
import type { Envelope, Point, Receipt, ToolName } from "./lib/types";

export type Desk = {
  run: (command: string) => void;
  report: (receipts: Receipt[]) => void;
  busy: boolean;
  /** "" for live data; "1" or "slow" when the page address carries ?sample. */
  sample: string;
};
export const DeskContext = createContext<Desk>({ run: () => {}, report: () => {}, busy: false, sample: "" });
export const useDesk = () => useContext(DeskContext);

export type PanelState = { loading: boolean; error?: string; sample: boolean; receipts: Receipt[]; routes: Route[] };
type State<T> = PanelState & { data?: T };
const inflight = new Map<string, Promise<Envelope<unknown>>>();

/** Fetches one normalised tool result. Numbers go from Monid to the panel and never through the model. */
export function useData<T>(tool: ToolName, params: Record<string, string | number | undefined>, enabled = true): State<T> {
  const { report, busy, sample } = useDesk();
  const key = JSON.stringify(params);
  const routes = useMemo(() => (enabled ? routesFor(tool, params) : []), [tool, key, enabled]); // eslint-disable-line react-hooks/exhaustive-deps
  const query = useMemo(() => {
    const search = new URLSearchParams();
    for (const [name, value] of Object.entries(params)) if (value !== undefined && value !== "") search.set(name, String(value));
    if (sample) search.set("sample", sample);
    return `/api/data/${tool}?${search}`;
  }, [tool, key, sample]); // eslint-disable-line react-hooks/exhaustive-deps
  const [state, setState] = useState<Omit<State<T>, "routes">>({ loading: true, sample: false, receipts: [] });
  const reported = useRef("");

  useEffect(() => {
    // While a screen is still streaming its arguments can be half-written; a call made then is paid for and wrong.
    if (!enabled || busy) return;
    let live = true;
    setState((s) => ({ ...s, loading: true, error: undefined }));
    let request = inflight.get(query);
    const first = !request;
    if (!request) {
      request = fetchThroughHost(query).then(async (response) => {
        const body = await response.json().catch(() => null);
        if (!response.ok) throw new Error(body?.error || "The data call failed.");
        return body as Envelope<unknown>;
      });
      inflight.set(query, request);
      request.finally(() => setTimeout(() => inflight.delete(query), 30000)).catch(() => {});
    }
    request
      .then((body) => {
        if (first && reported.current !== query) {
          reported.current = query;
          report(body.receipts);
        }
        if (live) setState({ data: body.data as T, loading: false, sample: body.receipts.some((r) => r.sample), receipts: body.receipts });
      })
      .catch((error: Error) => live && setState({ loading: false, sample: false, receipts: [], error: error.message }));
    return () => {
      live = false;
    };
  }, [query, enabled, busy]); // eslint-disable-line react-hooks/exhaustive-deps

  return { ...state, routes };
}

/** One frame state for a panel fed by several calls. A single failed call does not blank the others. */
export function merge(states: PanelState[]): PanelState {
  const failed = states.filter((s) => s.error);
  return {
    loading: states.some((s) => s.loading),
    error: failed.length === states.length ? failed[0]?.error : undefined,
    sample: states.some((s) => s.sample),
    receipts: states.flatMap((s) => s.receipts),
    routes: states.flatMap((s) => s.routes),
  };
}

export const fmt = {
  money(value?: number, digits = 2) {
    if (value === undefined || value === null || Number.isNaN(value)) return "—";
    const d = digits === 2 && Math.abs(value) < 1 && value !== 0 ? 4 : digits;
    return value.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: d, maximumFractionDigits: d });
  },
  big(value?: number, prefix = "") {
    if (value === undefined || value === null || Number.isNaN(value)) return "—";
    const abs = Math.abs(value);
    const [div, unit] = abs >= 1e12 ? [1e12, "T"] : abs >= 1e9 ? [1e9, "B"] : abs >= 1e6 ? [1e6, "M"] : abs >= 1e3 ? [1e3, "K"] : [1, ""];
    return (value < 0 ? "-" : "") + prefix + (abs / div).toLocaleString("en-US", { maximumFractionDigits: div === 1 ? 0 : 2 }) + unit;
  },
  delta(value?: number) {
    if (value === undefined || value === null || Number.isNaN(value)) return "—";
    return (value > 0 ? "+" : value < 0 ? "-" : "") + Math.abs(value).toFixed(Math.abs(value) < 0.01 && value !== 0 ? 4 : 2);
  },
  pct(value?: number, fraction = false) {
    if (value === undefined || value === null || Number.isNaN(value)) return "—";
    const v = fraction ? value * 100 : value;
    return (v > 0 ? "+" : "") + v.toFixed(2) + "%";
  },
  num(value?: number, digits = 2) {
    if (value === undefined || value === null || Number.isNaN(value)) return "—";
    return value.toLocaleString("en-US", { minimumFractionDigits: digits === 2 ? 2 : 0, maximumFractionDigits: digits });
  },
  /** A Monid charge: four decimals, because most calls cost a cent or less. */
  cost(value: number) {
    return "$" + (value >= 1 ? value.toFixed(2) : value.toFixed(4));
  },
};
export const tone = (value?: number) => (value === undefined || value === 0 ? "" : value > 0 ? "up" : "down");
export const arrow = (value?: number) => (value === undefined || value === 0 ? "" : value > 0 ? "▲" : "▼");

function Elapsed() {
  const [ms, setMs] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const id = setInterval(() => setMs(performance.now() - start), 100);
    return () => clearInterval(id);
  }, []);
  return <span className="elapsed">{(ms / 1000).toFixed(1)}s</span>;
}

/** What a panel shows while it waits: the Monid calls it is making, with their price and a running clock. */
function Calls({ routes, title }: { routes: Route[]; title: string }) {
  const { busy } = useDesk();
  return (
    <ul className="calls" role="status" aria-label={"Loading " + title}>
      {routes.map((r, i) => (
        <li key={i}>
          <span className="arrow">→</span>
          <span className="who">{r.provider}</span>
          <code>{r.endpoint}</code>
          <span className="dots" />
          <span className="fee">{r.price ? fmt.cost(r.price) : "free"}</span>
          {busy ? <span className="elapsed">queued</span> : <Elapsed />}
        </li>
      ))}
    </ul>
  );
}

const names = (items: { provider: string; endpoint: string }[]) => {
  const count = new Map<string, number>();
  for (const item of items) count.set(`${item.provider} ${item.endpoint}`, (count.get(`${item.provider} ${item.endpoint}`) ?? 0) + 1);
  return [...count].map(([name, n]) => (n > 1 ? `${name} ×${n}` : name)).join("  +  ");
};

/** The line under every panel: which Monid endpoint fed it, what it was billed and how long it took. */
function Via({ state }: { state: PanelState }) {
  if (!state.receipts.length) return null;
  if (state.sample)
    return (
      <footer className="via sample">
        <b>SAMPLE</b>
        <span className="path">live call: {names(state.routes)}</span>
        <span className="fee">{fmt.cost(state.routes.reduce((sum, r) => sum + r.price, 0))}</span>
      </footer>
    );
  const cost = state.receipts.reduce((sum, r) => sum + r.cost, 0);
  const ms = Math.max(...state.receipts.map((r) => r.ms ?? 0));
  const cached = state.receipts.every((r) => r.cached);
  return (
    <footer className="via">
      <b>MONID</b>
      <span className="path">{names(state.receipts)}</span>
      {ms > 0 && <span className="took">{(ms / 1000).toFixed(1)}s</span>}
      <span className="fee">{cached ? "cached" : cost ? fmt.cost(cost) : "free"}</span>
    </footer>
  );
}

const tint = (text: string) => {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${h} 42% 30%)`;
};

/**
 * Brand mark for a stock (by ticker), a coin (by symbol) or a website (its favicon, by domain). The picture is decoration loaded straight by the browser;
 * when there is none, or while a ticker is still being typed out by the model, a lettered tile stands in.
 */
export function Logo({ kind, symbol, size = 18 }: { kind: "stock" | "coin" | "site"; symbol?: string; size?: number }) {
  const { busy } = useDesk();
  const sym = (symbol ?? "").trim();
  const [failed, setFailed] = useState("");
  if (!sym) return null;
  const clean = kind === "site" ? /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(sym) && sym.length <= 80 : /^[A-Za-z0-9.\-]{1,10}$/.test(sym);
  const src =
    kind === "stock"
      ? `https://assets.parqet.com/logos/symbol/${sym.toUpperCase().replace(".", "-")}?format=png`
      : kind === "coin"
        ? `https://assets.coincap.io/assets/icons/${sym.toLowerCase()}@2x.png`
        : `https://www.google.com/s2/favicons?domain=${sym}&sz=64`;
  const box = { width: size, height: size, fontSize: Math.max(8, Math.round(size * 0.44)) };
  if (busy || !clean || failed === src)
    return (
      <span className="logo letter" style={{ ...box, background: tint(sym) }} aria-hidden>
        {sym.slice(0, size < 16 ? 1 : 2).toUpperCase()}
      </span>
    );
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={"logo " + kind} style={box} src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(src)} />;
}

/** The frame every panel shares: numbered title bar, the calls in flight, the body, and the receipt line. */
export function Panel(props: { title: string; tag?: string; wide?: boolean; state: PanelState; logo?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  const { state } = props;
  return (
    <section className={"panel" + (props.wide ? " wide" : "")}>
      <header>
        <span className="no" aria-hidden />
        {props.logo && <span className="marks">{props.logo}</span>}
        <h3>{props.title}</h3>
        {props.tag && <span className="tag">{props.tag}</span>}
        <span className="grow" />
        {props.actions}
      </header>
      <div className="body">
        {state.error ? (
          <p className="fault" role="alert">
            {state.error}
          </p>
        ) : state.loading ? (
          <Calls routes={state.routes} title={props.title} />
        ) : (
          props.children
        )}
      </div>
      {!state.loading && !state.error && <Via state={state} />}
    </section>
  );
}

/** Clickable ticker, coin or domain: opens that instrument's or site's screen. */
export function Sym({ symbol, command, kind = "stock" }: { symbol: string; command?: string; kind?: "stock" | "coin" | "site" }) {
  const { run, busy } = useDesk();
  return (
    <button className="sym" disabled={busy} onClick={() => run(command ?? symbol)} title={"Open " + symbol}>
      <Logo kind={kind} symbol={symbol} />
      {symbol}
    </button>
  );
}

export function Tabs<V extends string>({ value, options, onChange, label }: { value: V; options: readonly V[]; onChange: (v: V) => void; label: string }) {
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {options.map((option) => (
        <button key={option} role="tab" aria-selected={option === value} onClick={() => onChange(option)}>
          {option.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

/** Where a value sits between a low and a high, e.g. today's price inside the 52-week range. */
export function RangeBar({ label, low, high, value }: { label: string; low?: number; high?: number; value?: number }) {
  if (low === undefined || high === undefined || value === undefined || high <= low) return null;
  const at = Math.max(0, Math.min(1, (value - low) / (high - low)));
  return (
    <div className="range">
      <span className="k">{label}</span>
      <span>{fmt.num(low)}</span>
      <span className="track" role="img" aria-label={`${label}: ${Math.round(at * 100)}% of the way from low to high`}>
        <i style={{ left: `${at * 100}%` }} />
      </span>
      <span>{fmt.num(high)}</span>
    </div>
  );
}

const COLORS = ["var(--accent)", "#f5f5f5", "#ffb454", "#ff6ad5"];

/**
 * Price chart. One stock with open/high/low/close draws candles and volume; one series without them draws a line;
 * several series are rebased to percent change so they share an axis. `unit` says what a single line counts when it is not a price.
 */
export function Chart({ series, height = 280, kind, unit }: { series: { name: string; points: Point[] }[]; height?: number; kind?: "stock" | "coin" | "site"; unit?: string }) {
  const [hover, setHover] = useState<number | null>(null); // pointer position as a fraction of the plot width
  const live = series.filter((s) => s.points.length > 1);
  if (!live.length) return <p className="fault">No price history returned.</p>;

  const rebased = live.length > 1;
  const base = live[0].points;
  const n = base.length;
  const candles = !rebased && n <= 270 && base.every((p) => p.o !== undefined && p.h !== undefined && p.l !== undefined);
  const hasVolume = !rebased && base.some((p) => p.v);
  const W = 1000;
  const volH = hasVolume ? Math.round(height * 0.17) : 0;
  const priceH = height - volH - (hasVolume ? 8 : 0);

  const lines = live.map((s) => ({ name: s.name, pts: s.points.map((p) => ({ t: p.t, raw: p.c, val: rebased ? (p.c / s.points[0].c - 1) * 100 : p.c })) }));
  const t0 = Math.min(...live.map((s) => s.points[0].t));
  const t1 = Math.max(...live.map((s) => s.points[s.points.length - 1].t));
  const step = W / n;
  const xAt = (i: number) => (candles ? (i + 0.5) * step : (i / (n - 1)) * W);
  const xT = (t: number) => ((t - t0) / (t1 - t0 || 1)) * W;

  const values = candles ? base.flatMap((p) => [p.h as number, p.l as number]) : lines.flatMap((l) => l.pts.map((p) => p.val));
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  const pad = (hi - lo || Math.abs(hi) || 1) * 0.07;
  lo -= pad;
  hi += pad;
  const y = (v: number) => priceH - ((v - lo) / (hi - lo)) * priceH;
  const maxVol = Math.max(...base.map((p) => p.v ?? 0), 1);

  const index = hover === null ? null : candles ? Math.min(n - 1, Math.floor(hover * n)) : Math.round(hover * (n - 1));
  const hoverT = hover === null ? null : rebased ? t0 + hover * (t1 - t0) : base[index as number].t;
  const hoverX = hover === null ? null : rebased ? hover * W : xAt(index as number);
  const shown = base[index ?? n - 1];

  const long = t1 - t0 > 400 * 864e5;
  const date = (t: number, full = false) =>
    new Date(t).toLocaleDateString("en-US", long && !full ? { month: "short", year: "2-digit" } : { month: "short", day: "numeric", year: full ? "numeric" : undefined });
  const axis = (v: number) => (rebased ? (v > 0 ? "+" : "") + v.toFixed(0) + "%" : unit ? fmt.big(Math.round(v)) : v >= 1000 ? v.toLocaleString("en-US", { maximumFractionDigits: 0 }) : v.toFixed(2));
  const yTicks = [0.1, 0.3, 0.5, 0.7, 0.9].map((f) => lo + (hi - lo) * f);
  const xTicks = [0.07, 0.285, 0.5, 0.715, 0.93].map((f) => {
    const i = Math.round(f * (n - 1));
    return rebased ? { left: f * 100, t: t0 + f * (t1 - t0) } : { left: (xAt(i) / W) * 100, t: base[i].t };
  });

  const first = base[0].c;
  const last = base[n - 1].c;
  const up = last >= first;
  const path = (pts: { t: number; val: number }[], byIndex: boolean) => pts.map((p, i) => `${i ? "L" : "M"}${(byIndex ? xAt(i) : xT(p.t)).toFixed(1)},${y(p.val).toFixed(1)}`).join(" ");
  const nearest = (pts: { t: number; raw: number; val: number }[]) =>
    hoverT === null ? pts[pts.length - 1] : pts.reduce((best, p) => (Math.abs(p.t - hoverT) < Math.abs(best.t - hoverT) ? p : best), pts[0]);

  return (
    <div className="chart">
      <div className="readout">
        {rebased ? (
          lines.map((l, i) => (
            <span key={l.name}>
              <i style={{ background: COLORS[i % COLORS.length] }} />
              {kind && <Logo kind={kind} symbol={l.name} size={14} />}
              {l.name} <b className={tone(nearest(l.pts).val)}>{fmt.pct(nearest(l.pts).val)}</b>
            </span>
          ))
        ) : candles ? (
          <>
            <span>
              O <b>{fmt.num(shown.o)}</b>
            </span>
            <span>
              H <b>{fmt.num(shown.h)}</b>
            </span>
            <span>
              L <b>{fmt.num(shown.l)}</b>
            </span>
            <span>
              C <b className={(shown.c ?? 0) >= (shown.o ?? 0) ? "up" : "down"}>{fmt.num(shown.c)}</b>
            </span>
            {!!shown.v && (
              <span>
                VOL <b>{fmt.big(shown.v)}</b>
              </span>
            )}
          </>
        ) : (
          <span>
            {lines[0].name} <b>{unit ? fmt.num(shown.c, 0) + " " + unit : fmt.money(shown.c)}</b>
          </span>
        )}
        <span className="grow" />
        {!rebased && hover === null && (
          <span className={up ? "up" : "down"}>
            {arrow(last - first)} {fmt.pct((last / first - 1) * 100)} over the range
          </span>
        )}
        <span className="muted">{hoverT !== null ? date(hoverT, true) : `${date(t0, true)} → ${date(t1, true)}`}</span>
      </div>

      <div className="plot" style={{ height }}>
        <svg
          viewBox={`0 0 ${W} ${height}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={`Price chart, ${lines.map((l) => l.name).join(" and ")}`}
          onPointerMove={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            setHover(Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)));
          }}
          onPointerLeave={() => setHover(null)}
        >
          <defs>
            <linearGradient id="fade" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--accent)" stopOpacity="0.3" />
              <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {yTicks.map((v) => (
            <line key={v} x1={0} x2={W} y1={y(v)} y2={y(v)} className="gridline" vectorEffect="non-scaling-stroke" />
          ))}
          {rebased && <line x1={0} x2={W} y1={y(0)} y2={y(0)} className="zero" vectorEffect="non-scaling-stroke" />}

          {hasVolume &&
            base.map((p, i) => {
              const h = ((p.v ?? 0) / maxVol) * volH;
              const w = step * 0.66;
              return <rect key={i} x={(i + 0.5) * step - w / 2} y={height - h} width={w} height={h} className={"vol " + ((p.c ?? 0) >= (p.o ?? p.c) ? "up" : "down")} />;
            })}

          {candles
            ? base.map((p, i) => {
                const rise = p.c >= (p.o as number);
                const top = y(Math.max(p.c, p.o as number));
                const bottom = y(Math.min(p.c, p.o as number));
                const w = step * 0.66;
                return (
                  <g key={i} className={"candle " + (rise ? "up" : "down")}>
                    <line x1={xAt(i)} x2={xAt(i)} y1={y(p.h as number)} y2={y(p.l as number)} vectorEffect="non-scaling-stroke" />
                    <rect x={xAt(i) - w / 2} y={top} width={w} height={Math.max(bottom - top, 0.8)} />
                  </g>
                );
              })
            : lines.map((l, i) => (
                <g key={l.name}>
                  {!rebased && <path d={`${path(l.pts, true)} L${W},${priceH} L0,${priceH} Z`} fill="url(#fade)" />}
                  <path d={path(l.pts, !rebased)} fill="none" stroke={COLORS[i % COLORS.length]} strokeWidth={1.6} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
                </g>
              ))}

          {hoverX !== null && <line x1={hoverX} x2={hoverX} y1={0} y2={height} className="cross" vectorEffect="non-scaling-stroke" />}
        </svg>
        {yTicks.map((v) => (
          <span key={v} className="ytick" style={{ top: `${(y(v) / height) * 100}%` }}>
            {axis(v)}
          </span>
        ))}
        {!rebased && (
          <span className={"ptag " + (up ? "up" : "down")} style={{ top: `${(y(last) / height) * 100}%` }}>
            {axis(last)}
          </span>
        )}
      </div>
      <div className="xaxis" aria-hidden>
        {xTicks.map((tick) => (
          <span key={tick.left} style={{ left: `${tick.left}%` }}>
            {date(tick.t)}
          </span>
        ))}
      </div>
    </div>
  );
}
