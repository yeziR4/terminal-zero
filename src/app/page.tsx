"use client";
import { Renderer } from "@openuidev/react-lang";
import { CornerDownLeft, Receipt as ReceiptIcon, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { library } from "../library";
import type { Receipt } from "../lib/types";
import { DeskContext } from "../terminal";

type Screen = { id: number; command: string; program: string; streaming: boolean; error?: string };

// List prices of the subscriptions this terminal stands in for, per month.
const REPLACED = [
  { name: "Bloomberg Terminal", monthly: 2665 },
  { name: "CoinGecko API Analyst", monthly: 129 },
];
const STARTERS = [
  ["NVDA", "One stock, every angle"],
  ["compare NVDA, AMD and INTC", "Rebased price race"],
  ["who is buying TSLA", "Insiders and holders"],
  ["crypto overview", "Top coins and sentiment"],
  ["bitcoin vs ethereum this year", "Two coins, one chart"],
  ["odds of a Fed rate cut", "Prediction markets"],
  ["market movers", "What is moving today"],
  ["app store rankings for trading apps", "Find a tool at runtime"],
];
const usd = (n: number) => "$" + (n < 1 ? n.toFixed(4) : n.toFixed(2));

export default function Page() {
  const [screens, setScreens] = useState<Screen[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [ledger, setLedger] = useState(false);
  const nextId = useRef(1);
  const abort = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const busy = screens.some((s) => s.streaming);
  const current = screens.find((s) => s.id === active);

  const run = useCallback(
    async (raw: string) => {
      const command = raw.trim();
      if (!command) return;
      abort.current?.abort();
      const controller = (abort.current = new AbortController());
      const id = nextId.current++;
      const context = screens.find((s) => s.id === active)?.command ?? "";
      setScreens((list) => [...list.filter((s) => !s.streaming).slice(-7), { id, command, program: "", streaming: true }]);
      setActive(id);
      setInput("");
      const patch = (change: Partial<Screen>) => setScreens((list) => list.map((s) => (s.id === id ? { ...s, ...change } : s)));
      try {
        const response = await fetch("/api/screen", {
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
  const desk = useMemo(() => ({ run, report, busy }), [run, report, busy]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const spent = receipts.reduce((sum, r) => sum + r.cost, 0);
  const paid = receipts.filter((r) => !r.sample && !r.cached && r.cost > 0);
  const cached = receipts.filter((r) => r.cached).length;
  const sampled = receipts.some((r) => r.sample);
  const seat = REPLACED.reduce((sum, r) => sum + r.monthly, 0);

  function close(id: number) {
    setScreens((list) => {
      const rest = list.filter((s) => s.id !== id);
      if (active === id) setActive(rest.at(-1)?.id ?? null);
      return rest;
    });
  }

  return (
    <DeskContext.Provider value={desk}>
      <main>
        <header className="bar">
          <button className="brand" onClick={() => setActive(null)} aria-label="Home">
            TERMINAL<b>ZERO</b>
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
              placeholder="Ticker, coin or question. Press / to focus"
              aria-label="Command"
              autoFocus
              spellCheck={false}
            />
            <button disabled={!input.trim()} aria-label="Run command">
              <CornerDownLeft size={16} />
            </button>
          </form>
          <button className="meter" onClick={() => setLedger(!ledger)} aria-expanded={ledger} title="Show every Monid call this session">
            <ReceiptIcon size={15} />
            <span>
              <b>{usd(spent)}</b> this session
            </span>
            <span className="muted">
              {paid.length} paid call{paid.length === 1 ? "" : "s"}{cached ? ` · ${cached} cached` : ""} · seat price ${seat.toLocaleString("en-US")}/mo
            </span>
          </button>
        </header>

        {!!screens.length && (
          <nav className="trail" aria-label="Open screens">
            {screens.map((s) => (
              <span key={s.id} className={s.id === active ? "on" : ""}>
                <button onClick={() => setActive(s.id)}>{s.command}</button>
                <button aria-label={"Close " + s.command} onClick={() => close(s.id)}>
                  <X size={12} />
                </button>
              </span>
            ))}
          </nav>
        )}

        {sampled && (
          <p className="notice">Panels marked “Sample data” show illustrative figures. Add MONID_API_KEY to run them live through Monid.</p>
        )}

        {ledger && (
          <aside className="ledger">
            <h3>
              Session receipt
              <button onClick={() => setLedger(false)} aria-label="Close receipt">
                <X size={14} />
              </button>
            </h3>
            <table>
              <tbody>
                {receipts.map((r, i) => (
                  <tr key={i}>
                    <td>{r.tool}</td>
                    <td className="muted">
                      {r.provider} <code>{r.endpoint}</code>
                    </td>
                    <td className="r">{r.sample ? "sample" : r.cached ? "cached" : usd(r.cost)}</td>
                  </tr>
                ))}
                {!receipts.length && (
                  <tr>
                    <td className="muted">No calls yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
            <p>
              Total <b>{usd(spent)}</b>
            </p>
            {REPLACED.map((r) => (
              <p key={r.name} className="muted">
                {r.name}: ${r.monthly.toLocaleString("en-US")}/mo list price
              </p>
            ))}
          </aside>
        )}

        {current ? (
          <div className="stage" key={current.id}>
            {current.program && <Renderer library={library} response={current.program} isStreaming={current.streaming} />}
            {current.streaming && !current.program && (
              <p className="status" role="status">
                Composing “{current.command}”…
              </p>
            )}
            {current.error && (
              <p className="fault" role="alert">
                {current.error} <button onClick={() => run(current.command)}>Retry</button>
              </p>
            )}
          </div>
        ) : (
          <section className="home">
            <h1>
              Ask the market. <span>Get the screen.</span>
            </h1>
            <p>
              Every answer is a working terminal screen, drawn live in OpenUI. Every figure comes straight from a Monid tool call, billed by the call
              instead of by the seat.
            </p>
            <div className="starters">
              {STARTERS.map(([command, hint]) => (
                <button key={command} onClick={() => run(command)}>
                  <b>{command}</b>
                  <small>{hint}</small>
                </button>
              ))}
            </div>
          </section>
        )}
      </main>
    </DeskContext.Provider>
  );
}
