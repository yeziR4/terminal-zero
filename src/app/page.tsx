"use client";
import { Renderer } from "@openuidev/react-lang";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { library } from "../library";
import { fetchThroughHost } from "../lib/retry";
import type { Coins, Receipt } from "../lib/types";
import { DeskContext, Logo, arrow, fmt, tone, useData, useDesk } from "../terminal";

type Screen = { id: number; command: string; program: string; streaming: boolean; error?: string };

// List prices of the subscriptions this terminal stands in for, per month. Bloomberg's is the widely reported figure.
const REPLACED = [
  { name: "Bloomberg Terminal", monthly: 2665, note: "reported list price, per seat", now: "about $0.06 a stock screen" },
  { name: "Semrush", monthly: 139.95, note: "published entry plan", now: "about $0.10 a site report" },
];
const SEAT = Math.round(REPLACED.reduce((sum, r) => sum + r.monthly, 0));

// desk, command, what you get, rough cost of the screen at list prices, and the marks shown beside the command
const MENU: [string, string, string, string, string[]][] = [
  ["EQUITY", "NVDA", "Quote, candles, financials, insiders, news", "≈ $0.06", ["stock:NVDA"]],
  ["EQUITY", "compare NVDA, AMD and INTC", "One rebased chart, a quote per company", "≈ $0.09", ["stock:NVDA", "stock:AMD", "stock:INTC"]],
  ["FLOW", "who is buying TSLA", "Insiders, Congress and institutions", "≈ $0.04", ["stock:TSLA"]],
  ["MARKET", "market movers", "What is moving today", "≈ $0.01", ["stock:AAPL", "stock:MSFT", "stock:AMZN"]],
  ["SEO", "stripe.com", "Authority, traffic, keywords, rivals, top pages", "≈ $0.10", ["site:stripe.com"]],
  ["SEO", "compare notion.so and coda.io", "Link growth, keyword gap, a card per site", "≈ $0.14", ["site:notion.so", "site:coda.io"]],
  ["SEO", "keyword ideas for invoice software", "Volume, difficulty, and who ranks today", "≈ $0.02", []],
  ["SEO", "audit linear.app", "Lighthouse scores and what to fix", "≈ $0.04", ["site:linear.app"]],
  ["CRYPTO", "crypto overview", "Top coins, sentiment, history", "≈ $0.01", ["coin:BTC", "coin:ETH", "coin:SOL"]],
  ["EVENTS", "odds of a Fed rate cut", "Prediction-market probabilities", "< $0.01", []],
  ["ANY", "app store rankings for trading apps", "Finds a Monid tool at runtime", "free", []],
];

// Decoration for the menu screen: a field of bits, the same on the server and in the browser.
const BITS = (() => {
  let seed = 7;
  const rows: string[] = [];
  for (let r = 0; r < 28; r++) {
    let row = "";
    for (let c = 0; c < 64; c++) {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      row += seed % 7 < 3 ? "1" : "0";
    }
    rows.push(row);
  }
  return rows.join("\n");
})();

const SKULL = ["..#######..", ".#########.", "###########", "##..###..##", "##..###..##", "###########", "#####.#####", ".#########.", "..#.#.#.#..", "..#.#.#.#.."];

/** Pixel skull, drawn here from squares: the mark for a product this terminal replaces. */
function Skull({ size, className }: { size: number; className?: string }) {
  return (
    <svg className={className} width={size} height={(size * SKULL.length) / 11} viewBox={`0 0 11 ${SKULL.length}`} shapeRendering="crispEdges" fill="currentColor" aria-hidden>
      {SKULL.flatMap((row, y) => [...row].map((cell, x) => (cell === "#" ? <rect key={x + "-" + y} x={x} y={y} width={1.02} height={1.02} /> : null)))}
    </svg>
  );
}

const clock = (at: number) => new Date(at).toLocaleTimeString("en-GB", { hour12: false });

/** The generated program, tinted: component names, strings and the references between statements. */
function Source({ program, streaming }: { program: string; streaming: boolean }) {
  const lines = program.replace(/\n+$/, "").split("\n");
  return (
    <ol className={"source" + (streaming ? " live" : "")}>
      {lines.map((line, i) => (
        <li key={i}>
          {line.split(/("(?:[^"\\]|\\.)*"?|\b[A-Z][A-Za-z]*(?=\()|\b[a-z_][a-z0-9_]*\b)/g).map((part, j) =>
            !part ? null : part.startsWith('"') ? (
              <span key={j} className="str">
                {part}
              </span>
            ) : /^[A-Z]/.test(part) ? (
              <span key={j} className="comp">
                {part}
              </span>
            ) : /^[a-z_]/.test(part) ? (
              <span key={j} className="ref">
                {part}
              </span>
            ) : (
              part
            ),
          )}
        </li>
      ))}
    </ol>
  );
}

/** Scrolling tape of the top coins. It is one Monid call like any other, so it shows up on the receipt. */
function Tape() {
  const { run, busy } = useDesk();
  const state = useData<Coins>("coins", { limit: 15 });
  const coins = state.data?.coins ?? [];
  const items = coins.map((c) => (
    <button key={c.id} disabled={busy} onClick={() => run(c.name + " coin")} title={"Open " + c.name}>
      <Logo kind="coin" symbol={c.symbol} size={14} />
      <b>{c.symbol}</b> {fmt.num(c.price, c.price < 1 ? 4 : 2)}{" "}
      <span className={tone(c.change24h)}>
        {arrow(c.change24h)}
        {Math.abs(c.change24h ?? 0).toFixed(2)}%
      </span>
    </button>
  ));
  return (
    <div className="tape" aria-label="Top coins">
      <span className="label">CRYPTO</span>
      {coins.length ? (
        <div className="reel">
          <div>{items}</div>
          <div aria-hidden>{items}</div>
        </div>
      ) : (
        <span className="muted wait">{state.error ? "tape unavailable" : "→ crawl4ai /coingecko/markets"}</span>
      )}
    </div>
  );
}

export default function Page() {
  const [screens, setScreens] = useState<Screen[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [rail, setRail] = useState(true);
  const [sample, setSample] = useState("");
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(0);
  const nextId = useRef(1);
  const abort = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const history = useRef<string[]>([]);
  const cursor = useRef(-1);
  const streaming = screens.some((s) => s.streaming);
  const current = screens.find((s) => s.id === active);

  // ?sample in the address runs every panel on sample data, so nothing is fetched until the address has been read.
  useEffect(() => {
    const search = new URLSearchParams(window.location.search);
    if (search.has("sample")) setSample(search.get("sample") === "slow" ? "slow" : "1");
    if (window.innerWidth < 1100) setRail(false);
    setReady(true);
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const run = useCallback(
    async (raw: string) => {
      const command = raw.trim();
      if (!command) return;
      abort.current?.abort();
      const controller = (abort.current = new AbortController());
      const id = nextId.current++;
      const context = screens.find((s) => s.id === active)?.command ?? "";
      history.current = [command, ...history.current.filter((c) => c !== command)].slice(0, 30);
      cursor.current = -1;
      setScreens((list) => [...list.filter((s) => !s.streaming).slice(-7), { id, command, program: "", streaming: true }]);
      setActive(id);
      setInput("");
      const patch = (change: Partial<Screen>) => setScreens((list) => list.map((s) => (s.id === id ? { ...s, ...change } : s)));
      try {
        const response = await fetchThroughHost("/api/screen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ command, context }),
          signal: controller.signal,
        });
        if (!response.ok || !response.body) throw new Error((await response.json().catch(() => null))?.error || "Could not compose this screen.");
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let program = "";
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          program += decoder.decode(value, { stream: true });
          patch({ program });
        }
        patch({ program, streaming: false, error: program.includes("Screen(") ? undefined : "The model did not return a screen. Try rephrasing." });
      } catch (error) {
        if (controller.signal.aborted) return;
        patch({ streaming: false, error: error instanceof Error ? error.message : "Could not compose this screen." });
      }
    },
    [screens, active],
  );

  const report = useCallback((items: Receipt[]) => setReceipts((list) => [...items, ...list].slice(0, 200)), []);
  const desk = useMemo(() => ({ run, report, busy: streaming || !ready, sample }), [run, report, streaming, ready, sample]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = document.activeElement?.tagName === "INPUT";
      if (e.key === "/" && !typing) {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (e.key === "Escape" && typing) {
        inputRef.current?.blur();
      } else if (e.altKey && /^[0-9]$/.test(e.key)) {
        e.preventDefault();
        setActive(e.key === "0" ? null : (screens[Number(e.key) - 1]?.id ?? active));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [screens, active]);

  const spent = receipts.reduce((sum, r) => sum + r.cost, 0);
  const paid = receipts.filter((r) => !r.sample && !r.cached && r.cost > 0).length;
  const cached = receipts.filter((r) => r.cached).length;
  const sampled = !!sample || receipts.some((r) => r.sample);
  const lines = current?.program ? current.program.replace(/\n+$/, "").split("\n").length : 0;

  function close(id: number) {
    setScreens((list) => {
      const rest = list.filter((s) => s.id !== id);
      if (active === id) setActive(rest.at(-1)?.id ?? null);
      return rest;
    });
  }

  return (
    <DeskContext.Provider value={desk}>
      <main className={rail ? "with-rail" : ""}>
        <header className="bar">
          <button className="brand" onClick={() => setActive(null)} aria-label="Menu">
            <b>T0</b>TERMINAL ZERO
          </button>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(input);
            }}
          >
            <span className="prompt">&gt;</span>
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
                e.preventDefault();
                const list = history.current;
                cursor.current = Math.max(-1, Math.min(list.length - 1, cursor.current + (e.key === "ArrowUp" ? 1 : -1)));
                setInput(cursor.current < 0 ? "" : list[cursor.current]);
              }}
              placeholder="TICKER, COIN, DOMAIN OR QUESTION"
              aria-label="Command"
              autoFocus
              spellCheck={false}
              autoComplete="off"
            />
            <button className="go" disabled={!input.trim()} aria-label="Run command">
              GO ⏎
            </button>
          </form>
          <button className="key" onClick={() => setRail(!rail)} aria-pressed={rail} title="Show the generated program and the Monid call log">
            SOURCE
          </button>
        </header>

        <Tape />

        <nav className="trail" aria-label="Open screens">
          <span className={active === null ? "on" : ""}>
            <button onClick={() => setActive(null)}>
              <i>0</i>
              <span>MENU</span>
            </button>
          </span>
          {screens.map((s, i) => (
            <span key={s.id} className={s.id === active ? "on" : ""}>
              <button onClick={() => setActive(s.id)}>
                <i>{i + 1}</i>
                <span>{s.command}</span>
              </button>
              <button className="x" aria-label={"Close " + s.command} onClick={() => close(s.id)}>
                ×
              </button>
            </span>
          ))}
        </nav>

        <div className="work">
          <div className="stage" key={current?.id ?? "home"}>
            {current ? (
              <>
                {current.program && <Renderer library={library} response={current.program} isStreaming={current.streaming} />}
                {current.streaming && (
                  <p className="status" role="status">
                    COMPOSING “{current.command}”
                  </p>
                )}
                {current.error && (
                  <p className="fault" role="alert">
                    {current.error} <button onClick={() => run(current.command)}>Retry</button>
                  </p>
                )}
              </>
            ) : (
              <section className="home">
                <div className="masthead">
                  <pre className="bits" aria-hidden>
                    {BITS}
                  </pre>
                  <div>
                    <p className={"pill" + (sampled ? " sample" : "")}>
                      <i />
                      {sampled ? "Sample data" : "Live"} · 26 Monid endpoints · 10 providers · screens in OpenUI
                    </p>
                    <h1>
                      We killed the <s>Bloomberg Terminal</s>
                      <br />
                      and <s>Semrush</s>.
                    </h1>
                  </div>
                  <Skull size={132} className="skull" />
                </div>
                <table className="kills">
                  <tbody>
                    {REPLACED.map((r) => (
                      <tr key={r.name}>
                        <td className="dead">
                          <Skull size={14} />
                        </td>
                        <td>{r.name}</td>
                        <td className="r">
                          <s>${r.monthly.toLocaleString("en-US", { maximumFractionDigits: 2 })}/mo</s>
                        </td>
                        <td className="muted">{r.note}</td>
                        <td className="now">{r.now}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="how">
                  Type a ticker, a coin, a domain or a question. The model writes an OpenUI program, the screen builds itself, and every figure on it
                  is a Monid tool call billed by the call. The model never writes a number.
                </p>
                <table className="menu">
                  <thead>
                    <tr>
                      <th>Desk</th>
                      <th>Command</th>
                      <th>Screen</th>
                      <th className="r">Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {MENU.map(([deskName, command, hint, cost, marks]) => (
                      <tr key={command} onClick={() => run(command)}>
                        <td className="desk">{deskName}</td>
                        <td>
                          <span className="cmd">
                            <button onClick={(e) => (e.stopPropagation(), run(command))}>{command}</button>
                            <span className="marks">
                              {marks.map((m) => (
                                <Logo key={m} kind={m.split(":")[0] as "stock" | "coin" | "site"} symbol={m.split(":")[1]} size={16} />
                              ))}
                            </span>
                          </span>
                        </td>
                        <td className="muted">{hint}</td>
                        <td className="r cost">{cost}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}
          </div>

          {rail && (
            <aside className="rail">
              <section>
                <h3>
                  OpenUI Lang
                  <span>{current?.streaming ? "streaming" : lines ? `${lines} lines` : "idle"}</span>
                </h3>
                {current?.program ? (
                  <Source program={current.program} streaming={current.streaming} />
                ) : (
                  <p className="muted">Run a command. The program the model writes for the screen streams in here, line by line.</p>
                )}
              </section>
              <section className="log">
                <h3>
                  Monid calls
                  <span>{fmt.cost(spent)}</span>
                </h3>
                {receipts.length ? (
                  <ul>
                    {receipts.map((r, i) => (
                      <li key={i}>
                        <time>{clock(r.at)}</time>
                        <span className="path">
                          {r.provider} <code>{r.endpoint}</code>
                        </span>
                        <span className={"fee" + (r.sample || r.cached ? " muted" : "")}>{r.sample ? "sample" : r.cached ? "cached" : r.cost ? fmt.cost(r.cost) : "free"}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="muted">Every tool call lands here with the amount Monid billed for it.</p>
                )}
              </section>
            </aside>
          )}
        </div>

        <footer className="statusbar">
          <span className={"led " + (streaming ? "busy" : "ok")}>{streaming ? "COMPOSING" : "READY"}</span>
          <span className={sampled ? "warn" : "ok"}>{sampled ? "SAMPLE DATA" : "MONID LIVE"}</span>
          <span>
            SESSION <b>{fmt.cost(spent)}</b> · {paid} PAID CALL{paid === 1 ? "" : "S"}
            {cached ? ` · ${cached} CACHED` : ""}
          </span>
          <span className="seat">
            SEATS REPLACED <s>${SEAT.toLocaleString("en-US")}/MO</s>
            {spent >= 0.005 && (
              <>
                {" "}
                = <b>{Math.floor(SEAT / spent).toLocaleString("en-US")}×</b> THIS SESSION
              </>
            )}
          </span>
          <span className="grow" />
          <span className="keys">
            <kbd>/</kbd> COMMAND <kbd>↑</kbd> HISTORY <kbd>ALT</kbd>+<kbd>1-9</kbd> SCREENS
          </span>
          <time>{now ? new Date(now).toISOString().slice(11, 19) + " UTC" : ""}</time>
        </footer>
      </main>
    </DeskContext.Provider>
  );
}
