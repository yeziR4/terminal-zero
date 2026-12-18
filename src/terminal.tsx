// Shared client runtime for the panels: the desk context, the data hook, formatters and the chart.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Envelope, Point, Receipt, ToolName } from "./lib/types";

export type Desk = {
  run: (command: string) => void;
  report: (receipts: Receipt[]) => void;
  busy: boolean;
};
export const DeskContext = createContext<Desk>({ run: () => {}, report: () => {}, busy: false });
export const useDesk = () => useContext(DeskContext);

type State<T> = { data?: T; error?: string; loading: boolean; sample: boolean };
const inflight = new Map<string, Promise<Envelope<unknown>>>();

/** Fetches one normalised tool result. Numbers go from Monid to the panel and never through the model. */
export function useData<T>(tool: ToolName, params: Record<string, string | number | undefined>, enabled = true) {
  const { report, busy } = useDesk();
  const query = useMemo(() => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== "") search.set(key, String(value));
    return `/api/data/${tool}?${search}`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool, JSON.stringify(params)]);
  const [state, setState] = useState<State<T>>({ loading: true, sample: false });
  const reported = useRef("");

  useEffect(() => {
    // While a screen is still streaming its arguments can be half-written; a call made then is paid for and wrong.
    if (!enabled || busy) return;
    let live = true;
    setState((s) => ({ ...s, loading: true, error: undefined }));
    let request = inflight.get(query);
    const first = !request;
    if (!request) {
      request = fetch(query).then(async (response) => {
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
        if (live) setState({ data: body.data as T, loading: false, sample: body.receipts.some((r) => r.sample) });
      })
      .catch((error: Error) => live && setState({ loading: false, sample: false, error: error.message }));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, enabled, busy]);

  return state;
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
    return (value > 0 ? "+" : value < 0 ? "-" : "") + "$" + Math.abs(value).toFixed(Math.abs(value) < 0.01 && value !== 0 ? 4 : 2);
  },
  pct(value?: number, fraction = false) {
    if (value === undefined || value === null || Number.isNaN(value)) return "—";
    const v = fraction ? value * 100 : value;
    return (v > 0 ? "+" : "") + v.toFixed(2) + "%";
  },
  num(value?: number, digits = 2) {
    if (value === undefined || value === null || Number.isNaN(value)) return "—";
    return value.toLocaleString("en-US", { maximumFractionDigits: digits });
  },
};
export const tone = (value?: number) => (value === undefined || value === 0 ? "" : value > 0 ? "up" : "down");

/** The frame every panel shares: title, source tag, loading and error states. */
export function Panel(props: {
  title: string;
  tag?: string;
  wide?: boolean;
  state?: { loading: boolean; error?: string; sample: boolean };
  actions?: ReactNode;
  children?: ReactNode;
}) {
  const { state } = props;
  return (
    <section className={"panel" + (props.wide ? " wide" : "")}>
      <header>
        <h3>{props.title}</h3>
        {props.tag && <span className="tag">{props.tag}</span>}
        {state?.sample && <span className="tag sample">Sample data</span>}
        <span className="grow" />
        {props.actions}
      </header>
      {state?.error ? (
        <p className="fault" role="alert">
          {state.error}
        </p>
      ) : state?.loading ? (
        <div className="skeleton" role="status" aria-label={"Loading " + props.title}>
          <i />
          <i />
          <i />
        </div>
      ) : (
        props.children
      )}
    </section>
  );
}

/** Clickable ticker or coin: opens that instrument's screen. */
export function Sym({ symbol, command }: { symbol: string; command?: string }) {
  const { run, busy } = useDesk();
  return (
    <button className="sym" disabled={busy} onClick={() => run(command ?? symbol)}>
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

const COLORS = ["var(--accent)", "#7aa2ff", "#ffb454", "#d38cff"];

/** Line chart with a hover readout. Several series are rebased to percent change so they share one axis. */
export function LineChart({ series, height = 220 }: { series: { name: string; points: Point[] }[]; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const live = series.filter((s) => s.points.length > 1);
  if (!live.length) return <p className="fault">No price history returned.</p>;
  const rebased = live.length > 1;
  const lines = live.map((s) => ({ name: s.name, pts: s.points.map((p) => ({ t: p.t, v: rebased ? (p.c / s.points[0].c - 1) * 100 : p.c, raw: p.c })) }));
  const all = lines.flatMap((l) => l.pts);
  const t0 = Math.min(...all.map((p) => p.t));
  const t1 = Math.max(...all.map((p) => p.t));
  let lo = Math.min(...all.map((p) => p.v));
  let hi = Math.max(...all.map((p) => p.v));
  const pad = (hi - lo || 1) * 0.08;
  lo -= pad;
  hi += pad;
  const W = 800;
  const x = (t: number) => ((t - t0) / (t1 - t0 || 1)) * W;
  const y = (v: number) => height - ((v - lo) / (hi - lo)) * height;
  const base = lines[0].pts;
  const at = hover === null ? null : base[Math.max(0, Math.min(base.length - 1, Math.round(hover * (base.length - 1))))];
  const date = (t: number) => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: t1 - t0 > 200 * 864e5 ? "2-digit" : undefined, hour: t1 - t0 < 6 * 864e5 ? "numeric" : undefined });
  const label = (v: number) => (rebased ? fmt.pct(v) : fmt.money(v));
  const first = base[0].v;
  const last = base[base.length - 1].v;

  return (
    <div className="chart">
      <div className="readout">
        {lines.map((l, i) => {
          const point = at ? l.pts.reduce((best, p) => (Math.abs(p.t - at.t) < Math.abs(best.t - at.t) ? p : best), l.pts[0]) : l.pts[l.pts.length - 1];
          return (
            <span key={l.name}>
              <i style={{ background: COLORS[i % COLORS.length] }} />
              {l.name} <b>{rebased ? fmt.pct(point.v) : fmt.money(point.raw)}</b>
            </span>
          );
        })}
        <span className="grow" />
        <span className="muted">{at ? date(at.t) : `${date(t0)} → ${date(t1)}`}</span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${height}`}
        preserveAspectRatio="none"
        style={{ height }}
        role="img"
        aria-label={`Price chart, ${lines.map((l) => l.name).join(" and ")}`}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          setHover((e.clientX - box.left) / box.width);
        }}
        onPointerLeave={() => setHover(null)}
      >
        {[0.25, 0.5, 0.75].map((g) => (
          <line key={g} x1={0} x2={W} y1={height * g} y2={height * g} className="grid" />
        ))}
        {!rebased && (
          <path
            d={`M0,${height} ` + base.map((p) => `L${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ") + ` L${W},${height} Z`}
            fill={last >= first ? "var(--up)" : "var(--down)"}
            opacity={0.09}
          />
        )}
        {lines.map((l, i) => (
          <path
            key={l.name}
            d={l.pts.map((p, j) => `${j ? "L" : "M"}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ")}
            fill="none"
            stroke={rebased ? COLORS[i % COLORS.length] : last >= first ? "var(--up)" : "var(--down)"}
            strokeWidth={1.8}
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {at && <line x1={x(at.t)} x2={x(at.t)} y1={0} y2={height} className="cross" vectorEffect="non-scaling-stroke" />}
      </svg>
      <span className="ymax muted">{label(hi - pad)}</span>
      <span className="ymin muted">{label(lo + pad)}</span>
    </div>
  );
}
