// Server-only Monid client: one paid call per uncached request, capped by maxCost.
import type { Catalog, Receipt, ToolName } from "./types";
import { adapters } from "./adapters";
import { MonidError } from "./errors";
import { belowFloor } from "./guard";
import { sample } from "./sample";

export { MonidError };

export type Run = { output: unknown; cost: number; cached: boolean; ms: number };
const cache = new Map<string, { at: number; output: unknown }>();
const TTL = 5 * 60 * 1000;
// Filings, statements and daily closes change at most once a day, so they are held longer.
const SLOW_TTL = 60 * 60 * 1000;
// Rankings and link counts are monthly snapshots, so the SEO desk's calls are held for the hour as well.
const SLOW = /historical_quotes|financials|statistics|institutional_holdings|insider_trades|fear-greed|^\/labs\/|^\/backlinks\/|domain-rating/;
const MAX_COST = 0.06;

export const live = () => Boolean(process.env.MONID_API_KEY);

/** Runs one Monid endpoint. `input` is the endpoint's own input object, as `monid inspect` describes it. */
export async function run(provider: string, endpoint: string, input: unknown, signal?: AbortSignal): Promise<Run> {
  const key = JSON.stringify([provider, endpoint, input]);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < (SLOW.test(endpoint) ? SLOW_TTL : TTL)) return { output: hit.output, cost: 0, cached: true, ms: 0 };
  const started = Date.now();

  const response = await fetch("https://api.monid.ai/v1/run", {
    method: "POST",
    headers: { Authorization: "Bearer " + process.env.MONID_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ provider, endpoint, input, maxCost: MAX_COST }),
    signal,
  });
  let result = await response.json().catch(() => null);
  // Slow endpoints answer 202 with a run id; poll until the run settles.
  for (let i = 0; result?.runId && /^(RUNNING|PENDING|QUEUED)$/.test(result.status) && i < 45; i++) {
    await new Promise((resolve) => setTimeout(resolve, 900));
    signal?.throwIfAborted();
    const poll = await fetch("https://api.monid.ai/v1/runs/" + result.runId, { headers: { Authorization: "Bearer " + process.env.MONID_API_KEY }, signal });
    result = (await poll.json().catch(() => null)) ?? result;
  }
  const upstream = result?.providerResponse?.httpStatus;
  if (response.status === 429 || upstream === 429) throw new MonidError("Monid's rate limit was reached. Try again shortly.", 429);
  if (response.status === 402 || result?.status === "BLOCKED" || result?.errorCode === "MAX_COST_EXCEEDED")
    throw new MonidError("Monid declined the call: check the credit balance and per-call limit.", 402);
  if (!response.ok || upstream >= 400 || result?.status !== "COMPLETED" || result.output == null)
    throw new MonidError(`${provider} ${endpoint} did not return data.`);

  const billed = result?.cost?.value;
  cache.set(key, { at: Date.now(), output: result.output });
  return { output: result.output, cost: typeof billed === "number" ? billed : 0, cached: false, ms: Date.now() - started };
}

/** Free catalogue search. Works without a key, so runtime discovery is always live. */
export async function discover(query: string, signal?: AbortSignal): Promise<Catalog> {
  // The catalogue matches every word, so a long request is retried with fewer words.
  const words = query.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !["for", "the", "and", "with", "from"].includes(w));
  const attempts = [...new Set([query, words.slice(0, 3).join(" "), words.slice(0, 2).join(" "), words[0] ?? ""])].filter(Boolean);
  let items: Record<string, any>[] = [];
  for (const q of attempts) {
    const url = new URL("https://api.monid.ai/public/v1/endpoints");
    url.searchParams.set("q", q);
    url.searchParams.set("limit", "8");
    const response = await fetch(url, { signal });
    if (!response.ok) throw new MonidError("Monid's catalogue search is unavailable.");
    items = ((await response.json()) as { items?: Record<string, any>[] }).items ?? [];
    if (items.length) break;
  }
  return {
    query,
    tools: items.map((item) => {
      const price = item.price ?? {};
      const amount = price.amount?.value;
      const unit = { PER_CALL: "per call", PER_RESULT: "per result" }[price.type as string] ?? "from";
      return {
        provider: item.providerDisplayName || item.provider,
        endpoint: item.endpoint,
        name: item.displayName || item.endpoint,
        description: String(item.displayDescription || item.providerDisplayDescription || "").slice(0, 160),
        price: amount === 0 ? "Free" : typeof amount === "number" ? `$${amount} ${unit}` : "Priced on inspect",
      };
    }),
  };
}

export async function callTool(tool: ToolName, params: Record<string, string>, signal: AbortSignal) {
  const at = Date.now();
  if (tool === "discover") {
    const data = await discover(params.query || "", signal);
    return { data, receipts: [{ tool, provider: "monid", endpoint: "/public/v1/endpoints", cost: 0, cached: false, sample: false, at, ms: Date.now() - at }] satisfies Receipt[] };
  }
  // ?sample in the page address forces sample data, so the interface can be rehearsed without spending credit.
  // A public deployment also falls back to sample data once the wallet reaches its floor.
  if (!live() || params.sample || (await belowFloor(signal))) {
    if (params.sample === "slow") await new Promise((resolve) => setTimeout(resolve, 1500 + Math.random() * 3000));
    return { data: sample(tool, params), receipts: [{ tool, provider: "sample", endpoint: "/" + tool, cost: 0, cached: false, sample: true, at, ms: 0 }] satisfies Receipt[] };
  }
  const { data, calls } = await adapters[tool](params, (provider, endpoint, input) => run(provider, endpoint, input, signal));
  return {
    data,
    receipts: calls.map((c) => ({ tool, provider: c.provider, endpoint: c.endpoint, cost: c.run.cost, cached: c.run.cached, sample: false, at, ms: c.run.ms })) satisfies Receipt[],
  };
}
