// SEO desk adapters: Ahrefs for Domain Rating, DataForSEO for rankings, backlinks, keyword research, live results and page audits.
// Each mapping was written against a real payload from that endpoint.
import type * as T from "./types";
import type { Adapter } from "./adapters";
import { MonidError } from "./errors";

/** "https://www.Stripe.com/pricing" -> "stripe.com". Throws when the text is not a domain. */
export function site(value: string | undefined): string {
  const host = String(value ?? "").trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/^www\./, "").split(/[/?#\s]/)[0];
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) || host.length > 80) throw new MonidError("Give a domain such as stripe.com.", 400);
  return host;
}

// Google United States, English: the market every figure on the SEO desk describes.
const US = { location_code: 2840, language_code: "en" };
const first = (output: unknown): any => (Array.isArray(output) ? output[0] : undefined) ?? {};
const items = (output: unknown): any[] => (Array.isArray(first(output).items) ? first(output).items : []);
const whole = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? Math.round(value) : undefined);
const real = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : undefined);

/** A keyword row as the Labs endpoints describe it. */
function keyword(data: any): T.KeywordRow {
  const info = data?.keyword_info ?? {};
  const months = (Array.isArray(info.monthly_searches) ? [...info.monthly_searches] : [])
    .sort((a: any, b: any) => a.year - b.year || a.month - b.month)
    .map((m: any) => m.search_volume ?? 0);
  return {
    keyword: String(data?.keyword ?? ""),
    volume: whole(info.search_volume),
    cpc: real(info.cpc),
    difficulty: whole(data?.keyword_properties?.keyword_difficulty),
    intent: data?.search_intent_info?.main_intent ?? undefined,
    trend: months.length > 2 ? months : undefined,
  };
}

export const seoAdapters: Record<"site" | "site_keywords" | "site_rivals" | "site_pages" | "site_links" | "link_history" | "keyword_ideas" | "keyword_gap" | "serp" | "page_audit", Adapter> = {
  async site({ domain }, run) {
    const target = site(domain);
    const date = new Date().toISOString().slice(0, 10);
    const [rating, overview, links] = await Promise.allSettled([
      run("ahrefs", "/site-explorer/domain-rating", { queryParams: { target, date } }),
      run("dataforseo", "/labs/domain-rank-overview", { body: { target, ...US } }),
      run("dataforseo", "/backlinks/summary", { body: { target, internal_list_limit: 1, rank_scale: "one_hundred" } }),
    ]);
    if (rating.status === "rejected" && overview.status === "rejected" && links.status === "rejected") throw overview.reason;
    const data: T.Site = { domain: target, positions: [] };
    const calls = [];
    if (rating.status === "fulfilled") {
      const d = (rating.value.output as any)?.data;
      data.rating = real(d?.domain_rating);
      data.globalRank = whole(d?.ahrefs_rank);
      calls.push({ provider: "ahrefs", endpoint: "/site-explorer/domain-rating", run: rating.value });
    }
    if (overview.status === "fulfilled") {
      const o = items(overview.value.output)[0]?.metrics?.organic;
      if (o) {
        data.traffic = whole(o.etv);
        data.trafficValue = whole(o.estimated_paid_traffic_cost);
        data.keywords = whole(o.count);
        data.newKeywords = whole(o.is_new);
        data.upKeywords = whole(o.is_up);
        data.downKeywords = whole(o.is_down);
        data.lostKeywords = whole(o.is_lost);
        const sum = (...keys: string[]) => keys.reduce((total, key) => total + (o[key] ?? 0), 0);
        data.positions = [
          { label: "1", count: sum("pos_1") },
          { label: "2-3", count: sum("pos_2_3") },
          { label: "4-10", count: sum("pos_4_10") },
          { label: "11-20", count: sum("pos_11_20") },
          { label: "21-50", count: sum("pos_21_30", "pos_31_40", "pos_41_50") },
          { label: "51-100", count: sum("pos_51_60", "pos_61_70", "pos_71_80", "pos_81_90", "pos_91_100") },
        ];
      }
      calls.push({ provider: "dataforseo", endpoint: "/labs/domain-rank-overview", run: overview.value });
    }
    if (links.status === "fulfilled") {
      const b = first(links.value.output);
      data.backlinks = whole(b.backlinks);
      data.referringDomains = whole(b.referring_main_domains ?? b.referring_domains);
      data.spamScore = whole(b.backlinks_spam_score);
      data.brokenBacklinks = whole(b.broken_backlinks);
      calls.push({ provider: "dataforseo", endpoint: "/backlinks/summary", run: links.value });
    }
    if (data.rating === undefined && data.keywords === undefined && data.backlinks === undefined) throw new MonidError(`No search data is held for ${target}.`, 404);
    return { data, calls };
  },

  async site_keywords({ domain }, run) {
    const target = site(domain);
    const endpoint = "/labs/ranked-keywords";
    const call = await run("dataforseo", endpoint, { body: { target, ...US, limit: 25, item_types: ["organic"], order_by: ["ranked_serp_element.serp_item.etv,desc"] } });
    const rows: T.KeywordRow[] = items(call.output).map((item) => {
      const hit = item.ranked_serp_element?.serp_item ?? {};
      return {
        ...keyword(item.keyword_data),
        trend: undefined,
        position: whole(hit.rank_group),
        previous: whole(hit.rank_changes?.previous_rank_absolute),
        traffic: whole(hit.etv),
        url: hit.relative_url || hit.url || undefined,
      };
    });
    return { data: { domain: target, total: whole(first(call.output).total_count), rows } satisfies T.SiteKeywords, calls: [{ provider: "dataforseo", endpoint, run: call }] };
  },

  async site_rivals({ domain }, run) {
    const target = site(domain);
    const endpoint = "/labs/competitors-domain";
    const call = await run("dataforseo", endpoint, { body: { target, ...US, limit: 11, item_types: ["organic"], exclude_top_domains: true } });
    const rows: T.Rival[] = items(call.output)
      .filter((item) => item.domain && item.domain !== target)
      .slice(0, 10)
      .map((item) => ({
        domain: item.domain,
        shared: whole(item.intersections),
        avgPosition: real(item.avg_position),
        traffic: whole(item.full_domain_metrics?.organic?.etv),
        keywords: whole(item.full_domain_metrics?.organic?.count),
      }));
    return { data: { domain: target, rows } satisfies T.Rivals, calls: [{ provider: "dataforseo", endpoint, run: call }] };
  },

  async site_pages({ domain }, run) {
    const target = site(domain);
    const endpoint = "/labs/relevant-pages";
    const call = await run("dataforseo", endpoint, { body: { target, ...US, limit: 10, item_types: ["organic"], order_by: ["metrics.organic.etv,desc"] } });
    const rows: T.SitePage[] = items(call.output).map((item) => {
      const o = item.metrics?.organic ?? {};
      return { url: String(item.page_address ?? ""), traffic: whole(o.etv), keywords: whole(o.count), top3: (o.pos_1 ?? 0) + (o.pos_2_3 ?? 0) };
    });
    return { data: { domain: target, total: whole(first(call.output).total_count), rows } satisfies T.SitePages, calls: [{ provider: "dataforseo", endpoint, run: call }] };
  },

  async site_links({ domain }, run) {
    const target = site(domain);
    const endpoint = "/backlinks/referring-domains";
    const call = await run("dataforseo", endpoint, { body: { target, limit: 15, internal_list_limit: 1, order_by: ["rank,desc"], rank_scale: "one_hundred" } });
    const rows: T.RefDomain[] = items(call.output).map((item) => ({
      domain: item.domain,
      rank: whole(item.rank),
      backlinks: whole(item.backlinks),
      spam: whole(item.backlinks_spam_score),
      firstSeen: typeof item.first_seen === "string" ? item.first_seen.slice(0, 10) : undefined,
    }));
    return { data: { domain: target, total: whole(first(call.output).total_count), rows } satisfies T.SiteLinks, calls: [{ provider: "dataforseo", endpoint, run: call }] };
  },

  /** Referring domains month by month, shaped like a price history so the chart can draw and compare it. */
  async link_history({ domain }, run) {
    const target = site(domain);
    const endpoint = "/backlinks/history";
    const from = new Date();
    from.setUTCFullYear(from.getUTCFullYear() - 2, from.getUTCMonth(), 1);
    const call = await run("dataforseo", endpoint, { body: { target, date_from: from.toISOString().slice(0, 10), rank_scale: "one_hundred" } });
    const points: T.Point[] = items(call.output)
      .map((item) => ({ t: Date.parse(String(item.date).replace(" ", "T").replace(" +00:00", "Z")), c: item.referring_main_domains ?? item.referring_domains }))
      .filter((p) => Number.isFinite(p.t) && typeof p.c === "number")
      .sort((a, b) => a.t - b.t);
    if (points.length < 2) throw new MonidError(`No link history is held for ${target}.`, 404);
    return { data: { symbol: target, range: "2y", points } satisfies T.History, calls: [{ provider: "dataforseo", endpoint, run: call }] };
  },

  async keyword_ideas({ keyword: seed }, run) {
    const text = String(seed ?? "").trim().toLowerCase().slice(0, 80);
    if (!text) throw new MonidError("Give a keyword to research.", 400);
    const endpoint = "/labs/keyword-suggestions";
    const call = await run("dataforseo", endpoint, {
      body: { keyword: text, ...US, limit: 25, include_seed_keyword: true, ignore_synonyms: true, order_by: ["keyword_info.search_volume,desc"] },
    });
    const result = first(call.output);
    const rows = items(call.output).map(keyword);
    if (result.seed_keyword_data?.keyword_info && !rows.some((row) => row.keyword === text)) rows.unshift(keyword({ ...result.seed_keyword_data, keyword: result.seed_keyword_data.keyword ?? text }));
    return { data: { seed: text, total: whole(result.total_count), rows: rows.filter((row) => row.keyword) } satisfies T.KeywordIdeas, calls: [{ provider: "dataforseo", endpoint, run: call }] };
  },

  async keyword_gap({ a, b }, run) {
    const target1 = site(a);
    const target2 = site(b);
    const endpoint = "/labs/domain-intersection";
    const call = await run("dataforseo", endpoint, {
      body: { target1, target2, ...US, limit: 25, item_types: ["organic"], order_by: ["keyword_data.keyword_info.search_volume,desc"] },
    });
    const rows: T.KeywordRow[] = items(call.output).map((item) => ({
      ...keyword(item.keyword_data),
      trend: undefined,
      positionA: whole(item.first_domain_serp_element?.rank_group),
      positionB: whole(item.second_domain_serp_element?.rank_group),
    }));
    return { data: { a: target1, b: target2, total: whole(first(call.output).total_count), rows } satisfies T.KeywordGap, calls: [{ provider: "dataforseo", endpoint, run: call }] };
  },

  async serp({ keyword: query }, run) {
    const text = String(query ?? "").trim().slice(0, 100);
    if (!text) throw new MonidError("Give a search to look up.", 400);
    const endpoint = "/serp/google-organic";
    const call = await run("dataforseo", endpoint, { body: { keyword: text, ...US, depth: 10 } });
    const result = first(call.output);
    const results: T.SerpResult[] = items(call.output)
      .filter((item) => item.type === "organic" && item.title)
      .map((item) => {
        // The result link can be a Google redirect, so the site is read from the breadcrumb.
        const crumb = String(item.breadcrumb ?? "").match(/^https?:\/\/([^\s›/]+)/)?.[1];
        const direct = typeof item.url === "string" && !/^https?:\/\/(www\.)?google\.[a-z.]+\/(goto|url)/.test(item.url) ? item.url : undefined;
        const fromUrl = direct ? new URL(direct).hostname : undefined;
        const host = (crumb ?? fromUrl ?? String(item.website_name ?? item.domain ?? "")).replace(/^www\./, "");
        return { position: item.rank_group, title: item.title, host, url: direct ?? (crumb ? "https://" + crumb : undefined) };
      })
      .slice(0, 10);
    const NAMES: Record<string, string> = { ai_overview: "AI Overview", people_also_ask: "People also ask", related_searches: "Related searches", featured_snippet: "Featured snippet", local_pack: "Local pack", knowledge_graph: "Knowledge panel", video: "Videos", images: "Images", top_stories: "Top stories", paid: "Ads", shopping: "Shopping", popular_products: "Products" };
    const features = [...new Set<string>((result.item_types ?? []).filter((type: string) => type !== "organic").map((type: string) => NAMES[type] ?? type.replace(/_/g, " ")))];
    return { data: { keyword: text, results, features, checked: typeof result.datetime === "string" ? result.datetime.slice(0, 16) : undefined } satisfies T.Serp, calls: [{ provider: "dataforseo", endpoint, run: call }] };
  },

  async page_audit({ url }, run) {
    let page: URL;
    try {
      page = new URL(/^https?:\/\//i.test(url ?? "") ? url : "https://" + String(url ?? "").trim());
    } catch {
      throw new MonidError("Give a page address such as stripe.com/pricing.", 400);
    }
    if (!/^https?:$/.test(page.protocol) || !page.hostname.includes(".")) throw new MonidError("Give a page address such as stripe.com/pricing.", 400);
    const endpoint = "/onpage/lighthouse";
    const call = await run("dataforseo", endpoint, { body: { url: page.href, categories: ["performance", "accessibility", "best_practices", "seo"] } });
    // The report is large, so Monid hands back a link to it instead of the report itself.
    let report = Array.isArray(call.output) ? call.output[0] : (call.output as any)?.categories ? call.output : undefined;
    const link = (call.output as any)?.data?.download_link;
    if (!report && typeof link === "string" && /^https:\/\/[a-z0-9-]+\.monid\.ai\//.test(link)) {
      const file = await fetch(link, { signal: AbortSignal.timeout(20000) }).then((response) => (response.ok ? response.json() : null)).catch(() => null);
      report = Array.isArray(file) ? file[0] : file;
    }
    if (!report?.categories) throw new MonidError("The page audit did not come back.", 502);
    const audits = report.audits ?? {};
    const score = (value: unknown) => (typeof value === "number" ? Math.round(value * 100) : undefined);
    const METRICS: [string, string][] = [
      ["largest-contentful-paint", "Largest paint"],
      ["first-contentful-paint", "First paint"],
      ["total-blocking-time", "Blocking time"],
      ["cumulative-layout-shift", "Layout shift"],
      ["speed-index", "Speed index"],
    ];
    const data: T.PageAudit = {
      url: String(report.finalDisplayedUrl ?? report.finalUrl ?? page.href),
      scores: [
        ["performance", "Performance"],
        ["accessibility", "Accessibility"],
        ["best-practices", "Best practices"],
        ["seo", "SEO"],
      ].map(([key, label]) => ({ label, score: score(report.categories[key]?.score) })),
      metrics: METRICS.filter(([key]) => audits[key]?.displayValue).map(([key, label]) => ({ label, value: String(audits[key].displayValue).replace(/ /g, " "), score: score(audits[key].score) })),
      issues: Object.values<any>(audits)
        .filter((audit) => typeof audit.score === "number" && audit.score < 0.9 && /^(binary|numeric|metricSavings)$/.test(audit.scoreDisplayMode ?? "") && !METRICS.some(([key]) => key === audit.id) && !/^(interactive|max-potential-fid)$/.test(audit.id))
        .sort((x, y) => x.score - y.score)
        .slice(0, 7)
        .map((audit) => ({ title: String(audit.title).replace(/`/g, ""), detail: audit.displayValue ? String(audit.displayValue).replace(/ /g, " ") : undefined })),
    };
    return { data, calls: [{ provider: "dataforseo", endpoint, run: call }] };
  },
};
