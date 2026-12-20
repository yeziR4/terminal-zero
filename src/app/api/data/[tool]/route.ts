import { callLimit, giveBack, take, visitor } from "../../../../lib/guard";
import { callTool, live, MonidError } from "../../../../lib/monid";
import { sameOrigin } from "../../../../lib/origin";
import { TOOLS, type ToolName } from "../../../../lib/types";

export async function GET(request: Request, context: { params: Promise<{ tool: string }> }) {
  const { tool } = await context.params;
  if (!sameOrigin(request)) return Response.json({ error: "Open the terminal in its own page." }, { status: 403 });
  if (!(TOOLS as readonly string[]).includes(tool)) return Response.json({ error: "Unknown tool." }, { status: 404 });

  const params: Record<string, string> = {};
  for (const [key, value] of new URL(request.url).searchParams) {
    if (!/^[a-z_]{1,16}$/.test(key) || value.length > 160) return Response.json({ error: "Bad parameter." }, { status: 400 });
    params[key] = value.trim();
  }
  if (params.symbol && !/^[A-Za-z0-9.\-^=]{1,12}$/.test(params.symbol)) return Response.json({ error: "Bad symbol." }, { status: 400 });

  // Only calls that can cost money count against a visitor's limit.
  const who = visitor(request);
  const metered = live() && !params.sample && tool !== "discover";
  if (metered && !take("data", who, callLimit()))
    return Response.json({ error: `This public demo allows ${callLimit()} live calls per visitor every ten minutes. Add ?sample to the address to keep exploring on sample data.` }, { status: 429 });

  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(45000)]);
  try {
    const result = await callTool(tool as ToolName, params, signal);
    if (metered && result.receipts.every((r) => r.cached || r.sample)) giveBack("data", who);
    return Response.json(result);
  } catch (error) {
    const status = error instanceof MonidError ? error.status : 502;
    const message = signal.aborted ? "The data call timed out." : error instanceof MonidError ? error.message : "The data call failed.";
    return Response.json({ error: message }, { status });
  }
}
