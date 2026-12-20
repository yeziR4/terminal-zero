/**
 * A host can fail a request before it ever reaches this app, and such a reply is never this app's own:
 * every error this app sends is JSON. Nothing was called or billed in that case, so the request is sent again.
 * An error that is this app's own (JSON) is returned as it is and never retried, since a paid call may have run.
 */
export async function fetchThroughHost(input: string, init?: RequestInit): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(input, init);
    const ours = response.status < 500 || (response.headers.get("content-type") ?? "").includes("application/json");
    if (ours || attempt >= 3) return response;
    await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    init?.signal?.throwIfAborted();
  }
}
