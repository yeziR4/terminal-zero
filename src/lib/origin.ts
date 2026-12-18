// Paid work only starts from this app's own pages.
export function sameOrigin(request: Request) {
  const host = request.headers.get("host");
  const origin = request.headers.get("origin");
  if (origin) return origin === "http://" + host || origin === "https://" + host || origin === process.env.APP_ORIGIN;
  return request.headers.get("sec-fetch-site") === "same-origin";
}
