// Limits for a public deployment. Each one is off unless its variable is set, so a local run is never limited.
// The counters live in memory, so on serverless hosting they hold per instance: a brake on bursts, not an exact meter.
// The wallet floor below is the hard stop.
const WINDOW = 10 * 60 * 1000;
const hits = new Map<string, number[]>();

/** Paid data calls one visitor may start in ten minutes; 0 means no limit. */
export const callLimit = () => Math.max(0, Number(process.env.RATE_LIMIT) || 0);
/** Screens one visitor may compose in ten minutes. */
export const screenLimit = () => Math.ceil(callLimit() / 2);

export function visitor(request: Request) {
  return request.headers.get("x-nf-client-connection-ip") || request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
}

/** Counts one unit of work for this visitor. Returns false when they are over the limit. */
export function take(bucket: string, who: string, limit: number) {
  if (!limit) return true;
  const now = Date.now();
  const key = bucket + ":" + who;
  const recent = (hits.get(key) ?? []).filter((at) => now - at < WINDOW);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((at) => now - at < WINDOW)) hits.delete(k);
  return true;
}

/** Gives a unit back, for work that turned out to cost nothing. */
export function giveBack(bucket: string, who: string) {
  hits.get(bucket + ":" + who)?.pop();
}

let wallet: { at: number; low: boolean } | undefined;

/**
 * True when the Monid balance has fallen to MONID_FLOOR dollars. The deployment then stops paying and serves
 * labelled sample data, which keeps the rest of the credit for the owner.
 */
export async function belowFloor(signal?: AbortSignal) {
  const floor = Number(process.env.MONID_FLOOR) || 0;
  if (!floor) return false;
  if (wallet && Date.now() - wallet.at < 30000) return wallet.low;
  try {
    const response = await fetch("https://api.monid.ai/v1/wallet/balance", { headers: { Authorization: "Bearer " + process.env.MONID_API_KEY }, signal });
    const value = ((await response.json()) as { balance?: { value?: number } })?.balance?.value;
    // If the balance cannot be read, stay on the safe side and stop paying.
    wallet = { at: Date.now(), low: !response.ok || typeof value !== "number" || value <= floor };
  } catch {
    wallet = { at: Date.now(), low: true };
  }
  return wallet.low;
}
