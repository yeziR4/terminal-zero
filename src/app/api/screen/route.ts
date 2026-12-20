import { generateSystemPrompt } from "@openuidev/lang-core";
import OpenAI from "openai";
import library from "../../../generated/spec.json";
import { screenLimit, take, visitor } from "../../../lib/guard";
import { sameOrigin } from "../../../lib/origin";
import { examples, rules } from "../../../lib/prompt";

const system = generateSystemPrompt({ library: library as never, promptOptions: { additionalRules: rules, examples } });

function client() {
  const apiKey = process.env.LLM_API_KEY || process.env.GROQ_API_KEY;
  if (!apiKey) return null;
  const groq = !process.env.LLM_API_KEY;
  return {
    openai: new OpenAI({ apiKey, baseURL: process.env.LLM_BASE_URL || (groq ? "https://api.groq.com/openai/v1" : undefined), maxRetries: 1 }),
    model: process.env.LLM_MODEL || (groq ? "openai/gpt-oss-120b" : "gpt-4.1-mini"),
  };
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "Open the terminal in its own page." }, { status: 403 });
  const body = await request.json().catch(() => null);
  const command = typeof body?.command === "string" ? body.command.trim().slice(0, 200) : "";
  const context = typeof body?.context === "string" ? body.context.slice(0, 80) : "";
  if (!command) return Response.json({ error: "Type a ticker, a coin, a domain or a question." }, { status: 400 });
  if (!take("screen", visitor(request), screenLimit()))
    return Response.json({ error: `This public demo allows ${screenLimit()} screens per visitor every ten minutes. Try again shortly.` }, { status: 429 });
  const llm = client();
  if (!llm) return Response.json({ error: "Set LLM_API_KEY (or GROQ_API_KEY) to compose screens." }, { status: 503 });

  try {
    const completion = await llm.openai.chat.completions.create(
      {
        model: llm.model,
        temperature: 0.2,
        max_completion_tokens: 900,
        stream: true,
        messages: [
          { role: "system", content: system },
          { role: "user", content: JSON.stringify({ request: command, currentScreen: context || undefined }) },
        ],
      },
      { signal: request.signal },
    );
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for await (const chunk of completion) {
            const text = chunk.choices[0]?.delta?.content;
            if (text) controller.enqueue(encoder.encode(text));
          }
          controller.close();
        } catch (error) {
          controller.error(error);
        }
      },
    });
    return new Response(stream, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof OpenAI.APIError ? "The model could not compose this screen. Check the key and quota." : "Could not compose this screen. Try again.";
    return Response.json({ error: message }, { status: 502 });
  }
}
