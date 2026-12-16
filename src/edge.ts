import { viewFor } from "./analytics";
import { readCookie } from "./http";
import type { Storage } from "./types";

// Edge layer around the Hono app: counts page views and serves a short public cache of anonymous HTML.
//
// The cache is deliberately narrow so votes, flags and personal state stay correct:
//   - GET only, and only for a fixed set of pages (home, leaderboard, /post form, project pages, sitemap).
//   - Never when the visitor has the t21_voter cookie (they may have voted or flagged, so they see live state).
//   - Never when the URL carries state such as ?notice=, ?new=, ?q=, ?sort=, or ?repo= (only tracking params are ignored).
//   - Only 200 responses that do not set cookies.
// Votes, flags, task claims and every other POST bypass it entirely. Anonymous pages are at most CACHE_SECONDS stale.

export const CACHE_SECONDS = 60;
const TRACKING_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "ref",
  "fbclid",
  "gclid",
]);
const PROJECT_PAGE = /^\/project\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CAMPAIGN_PAGE = /^\/c\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\/results)?$/;
const CACHEABLE_FIXED = new Set(["/", "/board", "/leaderboard", "/post", "/sitemap.xml"]);

export interface CacheLike {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
}

export interface EdgeContext {
  waitUntil(promise: Promise<unknown>): void;
}

export interface EdgeApp<Env> {
  fetch(request: Request, env: Env, ctx: EdgeContext): Response | Promise<Response>;
}

export function cacheKeyFor(request: Request): Request | null {
  if (request.method !== "GET") return null;
  const cookie = request.headers.get("cookie") ?? undefined;
  if (readCookie(cookie, "t21_voter") !== null || readCookie(cookie, "t21_session") !== null) return null;
  const url = new URL(request.url);
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : url.pathname;
  if (!CACHEABLE_FIXED.has(path) && !PROJECT_PAGE.test(path) && !CAMPAIGN_PAGE.test(path)) return null;
  for (const key of url.searchParams.keys()) {
    if (!TRACKING_PARAMS.has(key)) return null;
  }
  return new Request(url.origin + path, { method: "GET" });
}

function withCacheControl(response: Response, value: string, marker: string): Response {
  const copy = new Response(response.body, response);
  copy.headers.set("Cache-Control", value);
  copy.headers.set("X-T21-Cache", marker);
  return copy;
}

export async function handleEdge<Env>(
  request: Request,
  env: Env,
  ctx: EdgeContext,
  app: EdgeApp<Env>,
  options: { cache: CacheLike | null; storage: Storage | null; now?: () => Date },
): Promise<Response> {
  const now = options.now ?? (() => new Date());
  const key = cacheKeyFor(request);
  let response: Response | undefined;

  if (key && options.cache) {
    const hit = await options.cache.match(key);
    if (hit) response = withCacheControl(hit, "public, max-age=0, s-maxage=" + CACHE_SECONDS, "HIT");
  }
  if (!response) {
    const fresh = await app.fetch(request, env, ctx);
    const cacheable =
      key !== null &&
      fresh.status === 200 &&
      !fresh.headers.has("Set-Cookie") &&
      /html|xml/i.test(fresh.headers.get("Content-Type") ?? "");
    if (cacheable) {
      const clientCopy = withCacheControl(fresh, "public, max-age=0, s-maxage=" + CACHE_SECONDS, options.cache ? "MISS" : "BYPASS");
      if (options.cache && key) {
        const stored = withCacheControl(clientCopy.clone(), "public, max-age=" + CACHE_SECONDS, "STORED");
        ctx.waitUntil(options.cache.put(key, stored).catch(() => undefined));
      }
      response = clientCopy;
    } else {
      response = fresh;
    }
  }

  if (options.storage) {
    const view = viewFor(request, response.status);
    if (view) {
      const storage = options.storage;
      ctx.waitUntil(
        storage.recordView(now().toISOString().slice(0, 10), view.path, view.kind, view.referrer).catch(() => undefined),
      );
    }
  }
  return response;
}
